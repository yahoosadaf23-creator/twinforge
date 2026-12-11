import type { FactorySnapshot } from '@twinforge/shared-types';
import {
  createRuntimeDynamoDbPort,
  createRuntimeLambdaInvokePort,
  getAwsTableConfig,
  type DynamoDbPort,
  type LambdaInvokePort,
} from '../shared/awsClients';
import { wakeSimulatorIfIdle } from '../shared/simulatorControl';

export interface WsLifecycleEvent {
  requestContext: {
    connectionId: string;
    routeKey: '$connect' | '$disconnect' | '$default';
  };
}

export async function handleWsConnection(
  event: WsLifecycleEvent,
  deps?: { ddb?: DynamoDbPort; runner?: LambdaInvokePort }
): Promise<{ statusCode: number }> {
  const cfg = getAwsTableConfig();
  const ddb = deps?.ddb ?? (await createRuntimeDynamoDbPort());
  const { connectionId, routeKey } = event.requestContext;

  if (routeKey === '$connect') {
    await ddb.putItem(cfg.wsConnectionsTable, {
      connectionId,
      connectedAt: Date.now(),
      ttlEpochSec: Math.floor(Date.now() / 1000) + 86400,
    });

    const runnerFn = process.env.SIMULATOR_RUNNER_FN;
    if (runnerFn || deps?.runner) {
      const stateItem = await ddb.getItem<{ snapshot?: FactorySnapshot }>(cfg.stateTable, {
        factoryId: 'twinforge-main',
      });
      if (stateItem?.snapshot?.runState === 'RUNNING') {
        const runner =
          deps?.runner ?? (runnerFn ? await createRuntimeLambdaInvokePort() : undefined);
        await wakeSimulatorIfIdle({
          ddb,
          runner,
          configTable: cfg.configTable,
          runnerFunctionName: runnerFn ?? 'TwinForge-SimulatorRunner',
          reason: 'WS_CONNECT',
        });
      }
    }
  } else if (routeKey === '$disconnect') {
    await ddb.deleteItem(cfg.wsConnectionsTable, { connectionId });
  }

  return { statusCode: 200 };
}

export const handler = async (event: WsLifecycleEvent) => handleWsConnection(event);
