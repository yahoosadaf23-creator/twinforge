import { describe, expect, it } from 'vitest';
import type { AwsFactoryEvent, FactorySnapshot } from '@twinforge/shared-types';
import { handleColorDetect } from '../lambda/color-detect/index';
import { handleBatchFormation } from '../lambda/batch-manager/index';
import { evaluateRouteAndEnergy } from '../lambda/route-energy/index';
import { handleDispatchTruck } from '../lambda/dispatch-truck/index';
import { handleFailure } from '../lambda/failure-handler/index';
import { handleApiCommand } from '../lambda/command-handler/index';
import { handleTelemetryIngest } from '../lambda/telemetry-ingest/index';
import { handleTwinMakerQuery } from '../lambda/twinmaker-connector/index';
import { runSimulatorChunk } from '../lambda/simulator-runner/index';
import { handleWsConnection } from '../lambda/ws-connection/index';
import { enqueueSimulatorCommand } from '../lambda/shared/simulatorControl';
import type {
  ApiGatewayWsPort,
  DynamoDbPort,
  EventBridgePort,
  IoTDataPort,
  LambdaInvokePort,
  SiteWisePort,
} from '../lambda/shared/awsClients';

function createMemoryPorts() {
  const tables = new Map<string, Map<string, Record<string, unknown>>>();
  const events: AwsFactoryEvent[] = [];
  const shadowUpdates: Array<{ thingName: string; desiredState: Record<string, unknown> }> = [];
  const iotPublishes: Array<{ topic: string; payload: Record<string, unknown> }> = [];
  const siteWiseWrites: Array<{ assetId: string; propertyId: string; value: unknown }> = [];
  const wsMessages: Array<{ connectionId: string; data: Record<string, unknown> }> = [];
  const lambdaInvocations: Array<{ functionName: string; payload?: Record<string, unknown> }> = [];

  const keyFor = (item: Record<string, unknown>) =>
    String(
      item.boxId ??
        item.batchId ??
        item.missionId ??
        item.factoryId ??
        item.configKey ??
        item.auditId ??
        item.connectionId ??
        'default'
    );

  const ddb: DynamoDbPort = {
    async getItem(tableName, key) {
      const item = tables.get(tableName)?.get(keyFor(key));
      return (item as never) ?? null;
    },
    async putItem(tableName, item) {
      if (!tables.has(tableName)) tables.set(tableName, new Map());
      tables.get(tableName)!.set(keyFor(item), item);
    },
    async updateItem(tableName, key, _expr, values) {
      const tbl = tables.get(tableName);
      const id = keyFor(key);
      const existing = tbl?.get(id) ?? { ...key };
      const next = { ...existing };
      for (const [k, v] of Object.entries(values)) {
        next[k.replace(/^:/, '')] = v;
      }
      tbl?.set(id, next);
    },
    async queryItems(tableName, params) {
      const items = Array.from(tables.get(tableName)?.values() ?? []);
      const status = params.expressionAttributeValues[':status'];
      const color = params.expressionAttributeValues[':color'];
      return items.filter(
        (i) => (!status || i.status === status) && (!color || i.color === color)
      ) as never;
    },
    async scanItems(tableName) {
      return Array.from(tables.get(tableName)?.values() ?? []) as never;
    },
    async deleteItem(tableName, key) {
      tables.get(tableName)?.delete(keyFor(key));
    },
  };

  const eb: EventBridgePort = {
    async putEvent(ev) {
      events.push(ev);
    },
  };

  const iot: IoTDataPort = {
    async updateThingShadow(thingName, desiredState) {
      shadowUpdates.push({ thingName, desiredState });
    },
    async publish(topic, payload) {
      iotPublishes.push({ topic, payload });
    },
  };

  const siteWise: SiteWisePort = {
    async putAssetPropertyValue(entry) {
      siteWiseWrites.push(entry);
    },
  };

  const ws: ApiGatewayWsPort = {
    async postToConnection(connectionId, data) {
      wsMessages.push({ connectionId, data });
    },
  };

  const lambdaInvoke: LambdaInvokePort = {
    async invokeAsync(functionName, payload) {
      lambdaInvocations.push({ functionName, payload });
    },
  };

  return {
    ddb,
    eb,
    iot,
    siteWise,
    ws,
    lambdaInvoke,
    events,
    shadowUpdates,
    iotPublishes,
    siteWiseWrites,
    wsMessages,
    lambdaInvocations,
  };
}

describe('TwinForge AWS Lambda & Step Functions Handlers', () => {
  it('classifies RGB box colour, persists to DynamoDB, and emits BoxScanned to EventBridge', async () => {
    const ports = createMemoryPorts();
    const res = await handleColorDetect(
      { boxId: 'BOX-101', sampledRgb: { r: 222, g: 55, b: 50 }, weightKg: 14 },
      ports
    );

    expect(res.detectedColor).toBe('RED');
    expect(res.status).toBe('SCANNED');
    expect(res.destinationZone).toBe('RED_ZONE');
    expect(ports.events[0]?.detailType).toBe('BoxScanned');

    const rejected = await handleColorDetect(
      { boxId: 'BOX-102', sampledRgb: { r: 120, g: 120, b: 120 }, rescanAttempts: 1 },
      ports
    );
    expect(rejected.status).toBe('REJECTED');
    expect(ports.events[1]?.detailType).toBe('BoxRejected');
  });

  it('groups boxes by colour into batches and emits BatchReady when full', async () => {
    const ports = createMemoryPorts();

    const first = await handleBatchFormation(
      { boxId: 'BOX-201', detectedColor: 'BLUE', maxBatchSize: 2 },
      ports
    );
    expect(first.batchReady).toBe(false);
    expect(first.batch.boxIds).toEqual(['BOX-201']);

    const second = await handleBatchFormation(
      { boxId: 'BOX-202', detectedColor: 'BLUE', maxBatchSize: 2 },
      ports
    );
    expect(second.batchReady).toBe(true);
    expect(second.batch.boxIds).toEqual(['BOX-201', 'BOX-202']);
    expect(ports.events.some((e) => e.detailType === 'BatchReady')).toBe(true);
  });

  it('plans A* route and forces CHARGING_STATION detour when truck battery is low', () => {
    const normalPlan = evaluateRouteAndEnergy({
      batchId: 'BATCH-1',
      targetZone: 'RED_ZONE',
      boxCount: 2,
      truckPosition: { x: 7.5, y: 0, z: -9 },
      batteryPct: 90,
    });
    expect(normalPlan.reachable).toBe(true);
    expect(normalPlan.requiresChargeFirst).toBe(false);
    expect(normalPlan.route.length).toBeGreaterThan(0);

    const lowBatteryPlan = evaluateRouteAndEnergy({
      batchId: 'BATCH-2',
      targetZone: 'GREEN_ZONE',
      boxCount: 3,
      truckPosition: { x: 7.5, y: 0, z: -9 },
      batteryPct: 18,
      chargingThresholdPct: 25,
    });
    expect(lowBatteryPlan.requiresChargeFirst).toBe(true);
    expect(lowBatteryPlan.chargeRoute?.reachable).toBe(true);
  });

  it('updates IoT Core Device Shadow on truck dispatch and failure handling', async () => {
    const ports = createMemoryPorts();
    const mission = await handleDispatchTruck(
      {
        batchId: 'BATCH-1',
        targetZone: 'RED_ZONE',
        route: [{ x: 13, y: 0, z: -9 }],
        estimatedEnergyPct: 4.5,
      },
      ports
    );
    expect(mission.status).toBe('ACTIVE');
    expect(ports.shadowUpdates[0]?.thingName).toBe('agv-truck-01');

    const fail = await handleFailure(
      {
        source: 'twinforge.stepfunctions',
        faultType: 'BLOCKED_PATH',
        message: 'Aisle blocked',
        thingName: 'agv-truck-01',
      },
      ports
    );
    expect(fail.safeStopTriggered).toBe(true);
  });

  it('enforces Cognito RBAC in API Gateway command handler', async () => {
    const ports = createMemoryPorts();

    const viewerRes = await handleApiCommand(
      {
        httpMethod: 'POST',
        path: '/api/v1/commands',
        body: JSON.stringify({ type: 'SIM_START' }),
        requestContext: { authorizer: { claims: { 'cognito:groups': ['VIEWER'] } } },
      },
      ports
    );
    expect(viewerRes.statusCode).toBe(403);

    const opFaultRes = await handleApiCommand(
      {
        httpMethod: 'POST',
        path: '/api/v1/commands',
        body: JSON.stringify({ type: 'FAULT_INJECT', fault: 'CONVEYOR_JAM' }),
        requestContext: { authorizer: { claims: { 'cognito:groups': ['OPERATOR'] } } },
      },
      ports
    );
    expect(opFaultRes.statusCode).toBe(403);

    const adminRes = await handleApiCommand(
      {
        httpMethod: 'POST',
        path: '/api/v1/commands',
        body: JSON.stringify({ type: 'CONVEYOR_SET_SPEED', speed: 3.2 }),
        requestContext: {
          authorizer: { claims: { 'cognito:username': 'boss', 'cognito:groups': ['ADMIN'] } },
        },
      },
      ports
    );
    expect(adminRes.statusCode).toBe(202);
    expect(ports.iotPublishes[0]?.topic).toBe('twinforge/commands/factory');
  });

  it('ingests IoT telemetry to SiteWise/DynamoDB/WS and serves TwinMaker UDQ queries', async () => {
    const ports = createMemoryPorts();
    await ports.ddb.putItem('TwinForge_WsConnections', { connectionId: 'conn-1' });

    const mockSnapshot = {
      runState: 'RUNNING',
      conveyor: { id: 'conveyor-main', status: 'RUNNING', speedMetersPerSec: 2.5, motorTempC: 41, boxesProcessed: 7, beltOffset: 0, name: 'Main' },
      scanner: { id: 'scanner-rgb-01', status: 'RUNNING', sensorMode: 'SIMULATED_RGB', lastDetectedColor: 'RED', lastRgb: null, lastConfidence: 0.96, totalScanned: 7, totalRejected: 0, activeScanFlash: 0, name: 'Scanner' },
      truck: { id: 'agv-truck-01', status: 'MOVING_TO_ZONE', batteryPct: 82, currentDestination: 'RED_ZONE', carriedBoxIds: ['BOX-1'] },
      metrics: { totalDelivered: 6, sortingAccuracyPct: 100 },
    } as unknown as FactorySnapshot;

    const ingestRes = await handleTelemetryIngest(
      {
        assetId: 'conveyor-main',
        motorTempC: 41,
        speedMetersPerSec: 2.5,
        snapshot: mockSnapshot,
      },
      ports
    );
    expect(ingestRes.siteWiseWrites).toBe(2);
    expect(ingestRes.wsBroadcasts).toBe(1);

    const twinRes = await handleTwinMakerQuery(
      { entityId: 'agv-truck-01', componentName: 'Telemetry', selectedProperties: ['batteryPct'] },
      ports
    );
    expect(twinRes.propertyValues.batteryPct).toBe(82);
  });

  it('runs chunked Lambda simulator with DynamoDB lease, WS broadcast, and auto-stop', async () => {
    const ports = createMemoryPorts();
    await ports.ddb.putItem('TwinForge_WsConnections', { connectionId: 'ws-viewer-1' });
    await enqueueSimulatorCommand(ports.ddb, 'TwinForge_FactoryConfig', { type: 'SIM_START' });

    const res = await runSimulatorChunk(
      {
        runnerId: 'test-runner-1',
        chunkDurationMs: 25,
        tickIntervalMs: 10,
        handoffEnabled: false,
      },
      {
        ...ports,
        sleepFn: () => new Promise((resolve) => setTimeout(resolve, 10)),
      }
    );

    expect(res.acquired).toBe(true);
    expect(res.commandsApplied).toBe(1);
    expect(res.ticks).toBeGreaterThan(0);
    expect(res.finalRunState).toBe('RUNNING');
    expect(ports.wsMessages.length).toBeGreaterThan(0);
    expect(ports.wsMessages[0]?.data.type).toBe('STATE_UPDATE');

    // Lease should be released after chunk completes so next wake-up can acquire it
    const leaseAfter = await ports.ddb.getItem('TwinForge_FactoryConfig', {
      configKey: 'simulator-lease',
    });
    expect(leaseAfter).toBeNull();
  });

  it('auto-wakes simulator on command and WebSocket reconnect when idle', async () => {
    const ports = createMemoryPorts();
    const cmdRes = await handleApiCommand(
      {
        httpMethod: 'POST',
        path: '/api/v1/commands',
        body: JSON.stringify({ type: 'SIM_START' }),
        requestContext: { authorizer: { claims: { 'cognito:username': 'op1', 'cognito:groups': ['OPERATOR'] } } },
      },
      { ddb: ports.ddb, iot: ports.iot, runner: ports.lambdaInvoke }
    );
    expect(cmdRes.statusCode).toBe(202);
    expect(ports.lambdaInvocations.length).toBe(1);
    expect(ports.lambdaInvocations[0]?.payload?.reason).toBe('COMMAND:SIM_START');

    await ports.ddb.putItem('TwinForge_FactoryState', {
      factoryId: 'twinforge-main',
      snapshot: { runState: 'RUNNING' },
    });
    const wsRes = await handleWsConnection(
      { requestContext: { connectionId: 'ws-2', routeKey: '$connect' } },
      { ddb: ports.ddb, runner: ports.lambdaInvoke }
    );
    expect(wsRes.statusCode).toBe(200);
    expect(ports.lambdaInvocations.length).toBe(2);
    expect(ports.lambdaInvocations[1]?.payload?.reason).toBe('WS_CONNECT');
  });
});
