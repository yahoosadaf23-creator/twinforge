import type { BatchEntity, SimulationCommand } from '@twinforge/shared-types';
import { DeviceShadowManager, FactorySimulationEngine } from '@twinforge/sim-engine';
import {
  createRuntimeDynamoDbPort,
  createRuntimeIoTDataPort,
  createRuntimeLambdaInvokePort,
  getAwsTableConfig,
  type DynamoDbPort,
  type IoTDataPort,
  type LambdaInvokePort,
} from '../shared/awsClients';
import { enqueueSimulatorCommand, wakeSimulatorIfIdle } from '../shared/simulatorControl';

export interface ApiGatewayHttpEvent {
  httpMethod: string;
  path: string;
  body?: string | null;
  requestContext?: {
    authorizer?: {
      claims?: {
        'cognito:username'?: string;
        email?: string;
        'cognito:groups'?: string[] | string;
      };
    };
  };
}

export interface ApiGatewayHttpResult {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
};

const ADMIN_ONLY_COMMANDS = new Set<SimulationCommand['type']>([
  'SIM_SET_COLOR_DIST',
  'SIM_SET_SPAWN_INTERVAL',
  'SIM_SET_SPEED',
  'SIM_SET_SEED',
  'SIM_TOGGLE_AUTO_SPAWN',
  'FAULT_INJECT',
  'FAULT_CLEAR_ALL',
  'TRUCK_SET_CAPACITY',
  'TRUCK_SET_CHARGING_THRESHOLD',
  'TRUCK_SET_BATTERY',
]);

const OPERATOR_COMMANDS = new Set<SimulationCommand['type']>([
  'SIM_START',
  'SIM_PAUSE',
  'SIM_RESUME',
  'SIM_RESET',
  'BOX_GENERATE',
  'CONVEYOR_TOGGLE',
  'CONVEYOR_SET_SPEED',
  'SCANNER_TOGGLE',
  'LOADER_TOGGLE',
  'TRUCK_SET_MODE',
  'TRUCK_TOGGLE_HEADLIGHTS',
  'TRUCK_DISPATCH',
  'TRUCK_MANUAL_LOAD',
  'TRUCK_MANUAL_UNLOAD',
  'TRUCK_STOP',
  'TRUCK_RESUME',
  'OBSTACLE_TOGGLE',
  'ALERT_RESOLVE',
]);

export function resolveCallerRole(event: ApiGatewayHttpEvent): {
  username: string;
  role: 'ADMIN' | 'OPERATOR' | 'VIEWER';
} {
  const claims = event.requestContext?.authorizer?.claims;
  const rawGroups = claims?.['cognito:groups'];
  const groups = Array.isArray(rawGroups)
    ? rawGroups
    : typeof rawGroups === 'string'
    ? rawGroups.split(',').map((g) => g.trim())
    : [];

  const upper = groups.map((g) => g.toUpperCase());
  const role = upper.includes('ADMIN')
    ? 'ADMIN'
    : upper.includes('OPERATOR')
    ? 'OPERATOR'
    : 'VIEWER';

  return {
    username: claims?.['cognito:username'] ?? claims?.email ?? 'anonymous',
    role,
  };
}

function respond(statusCode: number, payload: unknown): ApiGatewayHttpResult {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(payload),
  };
}

export async function handleApiCommand(
  event: ApiGatewayHttpEvent,
  deps?: { ddb?: DynamoDbPort; iot?: IoTDataPort; runner?: LambdaInvokePort }
): Promise<ApiGatewayHttpResult> {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }

  const cfg = getAwsTableConfig();
  const ddb = deps?.ddb ?? (await createRuntimeDynamoDbPort());
  const iot = deps?.iot ?? (await createRuntimeIoTDataPort());
  const runnerFn = process.env.SIMULATOR_RUNNER_FN;
  const runner =
    deps?.runner ?? (runnerFn ? await createRuntimeLambdaInvokePort() : undefined);
  const caller = resolveCallerRole(event);

  if (event.httpMethod === 'GET' && event.path.endsWith('/api/v1/state')) {
    const stateItem = await ddb.getItem<Record<string, unknown>>(cfg.stateTable, {
      factoryId: 'twinforge-main',
    });
    const batches = await ddb.scanItems<BatchEntity & Record<string, unknown>>(cfg.batchesTable, 50);
    if (!stateItem?.snapshot) {
      if (runnerFn) {
        const engine = new FactorySimulationEngine();
        const initialSnapshot = engine.getSnapshot();
        const initialShadows = new DeviceShadowManager(initialSnapshot).getAll();
        await ddb.putItem(cfg.stateTable, {
          factoryId: 'twinforge-main',
          snapshot: initialSnapshot,
          shadows: initialShadows,
          updatedAt: Date.now(),
        });
        return respond(200, {
          snapshot: initialSnapshot,
          shadows: initialShadows,
          batches,
          mqttMode: 'AWS_IOT_CORE_TLS',
        });
      }
      return respond(404, {
        error: 'No factory telemetry snapshot recorded in DynamoDB yet. Connect edge IoT device.',
      });
    }
    return respond(200, {
      snapshot: stateItem.snapshot,
      shadows: stateItem.shadows ?? {},
      batches,
      mqttMode: 'AWS_IOT_CORE_TLS',
    });
  }

  if (event.httpMethod === 'GET' && event.path.endsWith('/api/v1/batches')) {
    const batches = await ddb.scanItems(cfg.batchesTable, 100);
    return respond(200, { batches });
  }

  if (event.httpMethod === 'GET' && event.path.endsWith('/api/v1/alerts')) {
    const alerts = await ddb.scanItems(cfg.auditTable, 100);
    return respond(200, { alerts });
  }

  if (event.httpMethod === 'POST' && event.path.endsWith('/api/v1/commands')) {
    if (!event.body) {
      return respond(400, { error: 'Command body is required.' });
    }
    const cmd = JSON.parse(event.body) as SimulationCommand;

    if (caller.role === 'VIEWER') {
      return respond(403, { error: 'VIEWER role cannot issue factory commands.' });
    }
    if (ADMIN_ONLY_COMMANDS.has(cmd.type) && caller.role !== 'ADMIN') {
      return respond(403, { error: `Command ${cmd.type} requires ADMIN Cognito role.` });
    }
    if (!ADMIN_ONLY_COMMANDS.has(cmd.type) && !OPERATOR_COMMANDS.has(cmd.type)) {
      return respond(400, { error: `Unsupported command type: ${String((cmd as { type?: string }).type)}` });
    }

    await ddb.putItem(cfg.auditTable, {
      auditId: `cmd-${Date.now()}`,
      timestamp: Date.now(),
      type: 'COMMAND_AUDIT',
      username: caller.username,
      role: caller.role,
      command: cmd,
      resolved: true,
    });

    if (cmd.type === 'CONVEYOR_SET_SPEED') {
      await iot.updateThingShadow('conveyor-main', { speedMetersPerSec: cmd.speed });
    } else if (cmd.type === 'TRUCK_SET_MODE') {
      await iot.updateThingShadow('agv-truck-01', { mode: cmd.mode });
    } else if (cmd.type === 'TRUCK_SET_CAPACITY') {
      await iot.updateThingShadow('agv-truck-01', { loadCapacity: cmd.capacity });
    }

    await iot.publish('twinforge/commands/factory', cmd as unknown as Record<string, unknown>);

    if (runnerFn || deps?.runner) {
      await enqueueSimulatorCommand(ddb, cfg.configTable, cmd);
      await wakeSimulatorIfIdle({
        ddb,
        runner,
        configTable: cfg.configTable,
        runnerFunctionName: runnerFn ?? 'TwinForge-SimulatorRunner',
        reason: `COMMAND:${cmd.type}`,
      });
    }

    return respond(202, {
      ok: true,
      dispatchedTo: 'AWS_IOT_CORE',
      commandType: cmd.type,
      issuedBy: caller.username,
    });
  }

  return respond(404, { error: 'Route not found.' });
}

export const handler = async (event: ApiGatewayHttpEvent) => handleApiCommand(event);
