import {
  createRuntimeDynamoDbPort,
  getAwsTableConfig,
  type DynamoDbPort,
} from '../shared/awsClients';

export interface WsLifecycleEvent {
  requestContext: {
    connectionId: string;
    routeKey: '$connect' | '$disconnect' | '$default';
  };
}

export async function handleWsConnection(
  event: WsLifecycleEvent,
  deps?: { ddb?: DynamoDbPort }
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
  } else if (routeKey === '$disconnect') {
    await ddb.deleteItem(cfg.wsConnectionsTable, { connectionId });
  }

  return { statusCode: 200 };
}

export const handler = async (event: WsLifecycleEvent) => handleWsConnection(event);
