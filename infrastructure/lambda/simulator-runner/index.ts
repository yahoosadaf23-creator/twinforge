import type {
  AwsFactoryEvent,
  DeviceShadowDocument,
  FactorySnapshot,
  SimulationCommand,
} from '@twinforge/shared-types';
import {
  DeviceShadowManager,
  FactorySimulationEngine,
  type EngineDomainEvent,
  type ShadowThingName,
} from '@twinforge/sim-engine';
import {
  createRuntimeDynamoDbPort,
  createRuntimeEventBridgePort,
  createRuntimeLambdaInvokePort,
  createRuntimeWsPort,
  getAwsTableConfig,
  type ApiGatewayWsPort,
  type DynamoDbPort,
  type EventBridgePort,
  type LambdaInvokePort,
} from '../shared/awsClients';
import {
  SIMULATOR_LEASE_KEY,
  type QueuedCommandRecord,
  type SimulatorLeaseRecord,
} from '../shared/simulatorControl';

export interface SimulatorRunnerEvent {
  reason?: string;
  runnerId?: string;
  chunkDurationMs?: number;
  tickIntervalMs?: number;
  leaseTtlMs?: number;
  handoffEnabled?: boolean;
}

export interface SimulatorRunnerResult {
  acquired: boolean;
  ticks: number;
  commandsApplied: number;
  handoffTriggered: boolean;
  finalRunState?: FactorySnapshot['runState'];
}

interface StoredFactoryState extends Record<string, unknown> {
  factoryId: string;
  snapshot?: FactorySnapshot;
  shadows?: Record<string, DeviceShadowDocument>;
  updatedAt?: number;
}

interface WsConnectionRecord extends Record<string, unknown> {
  connectionId: string;
}

const DEFAULT_CHUNK_DURATION_MS = 240_000;
const DEFAULT_TICK_INTERVAL_MS = 1_000;
const DEFAULT_LEASE_TTL_MS = 45_000;
const LEASE_RENEW_INTERVAL_MS = 15_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function tryAcquireLease(
  ddb: DynamoDbPort,
  configTable: string,
  ownerId: string,
  ttlMs: number
): Promise<boolean> {
  if (ddb.acquireLease) {
    return ddb.acquireLease(configTable, SIMULATOR_LEASE_KEY, ownerId, ttlMs);
  }
  const existing = await ddb.getItem<SimulatorLeaseRecord>(configTable, {
    configKey: SIMULATOR_LEASE_KEY,
  });
  const now = Date.now();
  if (existing && Number(existing.expiresAtMs ?? 0) > now && existing.ownerId !== ownerId) {
    return false;
  }
  await ddb.putItem(configTable, {
    configKey: SIMULATOR_LEASE_KEY,
    ownerId,
    expiresAtMs: now + ttlMs,
    updatedAtMs: now,
  });
  return true;
}

function applyCommandWithShadows(
  engine: FactorySimulationEngine,
  shadows: DeviceShadowManager,
  cmd: SimulationCommand
): void {
  const snap = engine.getSnapshot();
  if (cmd.type === 'CONVEYOR_SET_SPEED') {
    shadows.updateDesired('conveyor-main', { speedMetersPerSec: cmd.speed }, snap);
  } else if (cmd.type === 'TRUCK_SET_MODE') {
    shadows.updateDesired('agv-truck-01', { mode: cmd.mode }, snap);
  } else if (cmd.type === 'TRUCK_SET_CAPACITY') {
    shadows.updateDesired('agv-truck-01', { loadCapacity: cmd.capacity }, snap);
  }
  engine.applyCommand(cmd);
  shadows.reconcileReported(engine.getSnapshot());
}

async function drainQueuedCommands(
  ddb: DynamoDbPort,
  configTable: string,
  engine: FactorySimulationEngine,
  shadows: DeviceShadowManager
): Promise<number> {
  const items = await ddb.scanItems<Record<string, unknown>>(configTable, 100);
  const queued = items
    .filter(
      (item): item is QueuedCommandRecord =>
        item.type === 'SIM_COMMAND' &&
        typeof item.configKey === 'string' &&
        Boolean(item.command)
    )
    .sort((a, b) => Number(a.createdAtMs ?? 0) - Number(b.createdAtMs ?? 0));

  for (const item of queued) {
    applyCommandWithShadows(engine, shadows, item.command);
    await ddb.deleteItem(configTable, { configKey: item.configKey });
  }
  return queued.length;
}

function mapDomainEventToAwsEvent(event: EngineDomainEvent): AwsFactoryEvent | null {
  if (event.eventType === 'BOX_SCANNED') {
    return {
      detailType: 'BoxScanned',
      source: 'twinforge.lambda',
      timestamp: event.timestamp,
      detail: {
        boxId: event.payload.boxId,
        sampledRgb: event.payload.rgb,
        weightKg: 12,
        detectedColor: event.payload.detectedColor,
        confidence: event.payload.confidence,
      },
    };
  }
  if (event.eventType === 'BOX_REJECTED') {
    return {
      detailType: 'BoxRejected',
      source: 'twinforge.lambda',
      timestamp: event.timestamp,
      detail: event.payload,
    };
  }
  if (event.eventType === 'FAULT_RAISED') {
    const msg = String(event.payload.message ?? '');
    return {
      detailType: msg.toLowerCase().includes('low battery') ? 'LowBattery' : 'MachineFault',
      source: 'twinforge.lambda',
      timestamp: event.timestamp,
      detail: {
        source: event.source,
        ...event.payload,
      },
    };
  }
  return null;
}

async function flushDomainEvents(
  pendingEvents: EngineDomainEvent[],
  eb?: EventBridgePort
): Promise<void> {
  if (!eb || pendingEvents.length === 0) {
    pendingEvents.length = 0;
    return;
  }
  const batch = pendingEvents.splice(0, pendingEvents.length);
  await Promise.all(
    batch.map(async (ev) => {
      const awsEvent = mapDomainEventToAwsEvent(ev);
      if (!awsEvent) return;
      try {
        await eb.putEvent(awsEvent);
      } catch (err) {
        console.warn('EventBridge putEvent failed:', (err as Error).message);
      }
    })
  );
}

async function persistAndBroadcast(params: {
  ddb: DynamoDbPort;
  ws?: ApiGatewayWsPort;
  stateTable: string;
  wsConnectionsTable: string;
  snapshot: FactorySnapshot;
  shadows: Record<ShadowThingName, DeviceShadowDocument>;
}): Promise<WsConnectionRecord[]> {
  const { ddb, ws, stateTable, wsConnectionsTable, snapshot, shadows } = params;
  await ddb.putItem(stateTable, {
    factoryId: 'twinforge-main',
    snapshot,
    shadows,
    updatedAt: Date.now(),
  });

  const connections = await ddb.scanItems<WsConnectionRecord>(wsConnectionsTable, 200);
  if (!ws || connections.length === 0) {
    return connections;
  }

  const frame = {
    type: 'STATE_UPDATE',
    snapshot,
    shadows,
    mqttMode: 'AWS_IOT_CORE_TLS',
  };

  await Promise.all(
    connections.map(async (conn) => {
      try {
        await ws.postToConnection(conn.connectionId, frame);
      } catch {
        await ddb.deleteItem(wsConnectionsTable, { connectionId: conn.connectionId });
      }
    })
  );

  return connections;
}

export async function runSimulatorChunk(
  event: SimulatorRunnerEvent = {},
  deps?: {
    ddb?: DynamoDbPort;
    eb?: EventBridgePort;
    ws?: ApiGatewayWsPort;
    lambdaInvoke?: LambdaInvokePort;
    sleepFn?: (ms: number) => Promise<void>;
  }
): Promise<SimulatorRunnerResult> {
  const cfg = getAwsTableConfig();
  const ddb = deps?.ddb ?? (await createRuntimeDynamoDbPort());
  const eb = deps?.eb ?? (await createRuntimeEventBridgePort());
  const ws =
    deps?.ws ?? (process.env.WS_MANAGEMENT_ENDPOINT ? await createRuntimeWsPort() : undefined);
  const lambdaInvoke = deps?.lambdaInvoke ?? (await createRuntimeLambdaInvokePort());
  const sleepFn = deps?.sleepFn ?? sleep;

  const runnerId =
    event.runnerId ?? `runner-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const chunkDurationMs =
    event.chunkDurationMs ?? Number(process.env.CHUNK_DURATION_MS ?? DEFAULT_CHUNK_DURATION_MS);
  const tickIntervalMs =
    event.tickIntervalMs ?? Number(process.env.TICK_INTERVAL_MS ?? DEFAULT_TICK_INTERVAL_MS);
  const leaseTtlMs = event.leaseTtlMs ?? Number(process.env.LEASE_TTL_MS ?? DEFAULT_LEASE_TTL_MS);
  const handoffEnabled = event.handoffEnabled ?? true;
  const selfFnName = process.env.AWS_LAMBDA_FUNCTION_NAME ?? process.env.SIMULATOR_RUNNER_FN;

  const acquired = await tryAcquireLease(ddb, cfg.configTable, runnerId, leaseTtlMs);
  if (!acquired) {
    return { acquired: false, ticks: 0, commandsApplied: 0, handoffTriggered: false };
  }

  const engine = new FactorySimulationEngine();
  const pendingEvents: EngineDomainEvent[] = [];
  const unsubscribe = engine.onEvent((ev) => {
    pendingEvents.push(ev);
  });

  let ticks = 0;
  let commandsApplied = 0;
  let handoffTriggered = false;
  let leaseReleased = false;

  try {
    const existingState = await ddb.getItem<StoredFactoryState>(cfg.stateTable, {
      factoryId: 'twinforge-main',
    });
    if (existingState?.snapshot) {
      engine.hydrateSnapshot(existingState.snapshot);
    }

    const shadows = new DeviceShadowManager(engine.getSnapshot());
    shadows.reconcileReported(engine.getSnapshot());

    commandsApplied += await drainQueuedCommands(ddb, cfg.configTable, engine, shadows);
    await flushDomainEvents(pendingEvents, eb);

    let connections = await persistAndBroadcast({
      ddb,
      ws,
      stateTable: cfg.stateTable,
      wsConnectionsTable: cfg.wsConnectionsTable,
      snapshot: engine.getSnapshot(),
      shadows: shadows.getAll(),
    });

    const chunkStartMs = Date.now();
    let lastLeaseRenewMs = chunkStartMs;
    const subStepsPerTick = Math.max(1, Math.round(tickIntervalMs / 50));

    while (
      engine.getSnapshot().runState === 'RUNNING' &&
      connections.length > 0 &&
      Date.now() - chunkStartMs < chunkDurationMs
    ) {
      await sleepFn(tickIntervalMs);

      for (let i = 0; i < subStepsPerTick; i += 1) {
        engine.step(0.05);
      }
      ticks += 1;

      commandsApplied += await drainQueuedCommands(ddb, cfg.configTable, engine, shadows);
      shadows.reconcileReported(engine.getSnapshot());
      await flushDomainEvents(pendingEvents, eb);

      connections = await persistAndBroadcast({
        ddb,
        ws,
        stateTable: cfg.stateTable,
        wsConnectionsTable: cfg.wsConnectionsTable,
        snapshot: engine.getSnapshot(),
        shadows: shadows.getAll(),
      });

      const now = Date.now();
      if (now - lastLeaseRenewMs >= LEASE_RENEW_INTERVAL_MS) {
        await tryAcquireLease(ddb, cfg.configTable, runnerId, leaseTtlMs);
        lastLeaseRenewMs = now;
      }
    }

    commandsApplied += await drainQueuedCommands(ddb, cfg.configTable, engine, shadows);
    shadows.reconcileReported(engine.getSnapshot());
    await flushDomainEvents(pendingEvents, eb);

    if (commandsApplied > 0 || ticks > 0) {
      connections = await persistAndBroadcast({
        ddb,
        ws,
        stateTable: cfg.stateTable,
        wsConnectionsTable: cfg.wsConnectionsTable,
        snapshot: engine.getSnapshot(),
        shadows: shadows.getAll(),
      });
    }

    const shouldHandoff =
      handoffEnabled &&
      Boolean(selfFnName) &&
      engine.getSnapshot().runState === 'RUNNING' &&
      connections.length > 0 &&
      Date.now() - chunkStartMs >= chunkDurationMs;

    await ddb.deleteItem(cfg.configTable, { configKey: SIMULATOR_LEASE_KEY });
    leaseReleased = true;

    if (shouldHandoff && selfFnName) {
      await lambdaInvoke.invokeAsync(selfFnName, { reason: 'CHUNK_HANDOFF' });
      handoffTriggered = true;
    }

    return {
      acquired: true,
      ticks,
      commandsApplied,
      handoffTriggered,
      finalRunState: engine.getSnapshot().runState,
    };
  } finally {
    unsubscribe();
    if (!leaseReleased) {
      await ddb.deleteItem(cfg.configTable, { configKey: SIMULATOR_LEASE_KEY }).catch(() => undefined);
    }
  }
}

export const handler = async (event: SimulatorRunnerEvent = {}) => runSimulatorChunk(event);
