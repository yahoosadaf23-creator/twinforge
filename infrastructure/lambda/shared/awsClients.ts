import type { AwsFactoryEvent } from '@twinforge/shared-types';

export interface DynamoDbPort {
  getItem<T extends Record<string, unknown>>(tableName: string, key: Record<string, unknown>): Promise<T | null>;
  putItem(tableName: string, item: Record<string, unknown>): Promise<void>;
  acquireLease?(
    tableName: string,
    configKey: string,
    ownerId: string,
    ttlMs: number
  ): Promise<boolean>;
  updateItem(
    tableName: string,
    key: Record<string, unknown>,
    updateExpression: string,
    expressionAttributeValues: Record<string, unknown>,
    expressionAttributeNames?: Record<string, string>
  ): Promise<void>;
  queryItems<T extends Record<string, unknown>>(
    tableName: string,
    params: {
      indexName?: string;
      keyConditionExpression: string;
      expressionAttributeValues: Record<string, unknown>;
      expressionAttributeNames?: Record<string, string>;
      limit?: number;
    }
  ): Promise<T[]>;
  scanItems<T extends Record<string, unknown>>(tableName: string, limit?: number): Promise<T[]>;
  deleteItem(tableName: string, key: Record<string, unknown>): Promise<void>;
}

export interface IoTDataPort {
  updateThingShadow(thingName: string, desiredState: Record<string, unknown>): Promise<void>;
  publish(topic: string, payload: Record<string, unknown>): Promise<void>;
}

export interface EventBridgePort {
  putEvent(event: AwsFactoryEvent): Promise<void>;
}

export interface SiteWisePort {
  putAssetPropertyValue(params: {
    assetId: string;
    propertyId: string;
    value: number | string | boolean;
    timestampMs: number;
  }): Promise<void>;
}

export interface ApiGatewayWsPort {
  postToConnection(connectionId: string, data: Record<string, unknown>): Promise<void>;
}

export interface LambdaInvokePort {
  invokeAsync(functionName: string, payload?: Record<string, unknown>): Promise<void>;
}

export interface AwsTableConfig {
  boxesTable: string;
  batchesTable: string;
  missionsTable: string;
  stateTable: string;
  configTable: string;
  auditTable: string;
  wsConnectionsTable: string;
  eventBusName: string;
}

export function getAwsTableConfig(env: NodeJS.ProcessEnv = process.env): AwsTableConfig {
  return {
    boxesTable: env.BOXES_TABLE ?? 'TwinForge_Boxes',
    batchesTable: env.BATCHES_TABLE ?? 'TwinForge_Batches',
    missionsTable: env.MISSIONS_TABLE ?? 'TwinForge_TruckMissions',
    stateTable: env.STATE_TABLE ?? 'TwinForge_FactoryState',
    configTable: env.CONFIG_TABLE ?? 'TwinForge_FactoryConfig',
    auditTable: env.AUDIT_TABLE ?? 'TwinForge_AuditLogs',
    wsConnectionsTable: env.WS_CONNECTIONS_TABLE ?? 'TwinForge_WsConnections',
    eventBusName: env.EVENT_BUS_NAME ?? 'twinforge-events',
  };
}

export async function createRuntimeDynamoDbPort(region = process.env.AWS_REGION ?? 'us-east-1'): Promise<DynamoDbPort> {
  const { DynamoDBClient } = await import('@aws-sdk/client-dynamodb');
  const lib = await import('@aws-sdk/lib-dynamodb');

  const doc = (lib.DynamoDBDocumentClient as unknown as {
    from: (
      c: unknown,
      opts?: { marshallOptions?: { removeUndefinedValues?: boolean } }
    ) => { send: (cmd: unknown) => Promise<Record<string, unknown>> };
  }).from(new DynamoDBClient({ region }), {
    marshallOptions: { removeUndefinedValues: true },
  });
  return {
    async getItem<T extends Record<string, unknown>>(tableName: string, key: Record<string, unknown>) {
      const res = await doc.send(new lib.GetCommand({ TableName: tableName, Key: key }));
      return (res.Item as T | undefined) ?? null;
    },
    async putItem(tableName: string, item: Record<string, unknown>) {
      await doc.send(new lib.PutCommand({ TableName: tableName, Item: item }));
    },
    async acquireLease(tableName: string, configKey: string, ownerId: string, ttlMs: number) {
      const now = Date.now();
      try {
        await doc.send(
          new lib.PutCommand({
            TableName: tableName,
            Item: {
              configKey,
              ownerId,
              expiresAtMs: now + ttlMs,
              updatedAtMs: now,
            },
            ConditionExpression:
              'attribute_not_exists(configKey) OR expiresAtMs < :now OR ownerId = :ownerId',
            ExpressionAttributeValues: {
              ':now': now,
              ':ownerId': ownerId,
            },
          })
        );
        return true;
      } catch (err) {
        if ((err as { name?: string }).name === 'ConditionalCheckFailedException') {
          return false;
        }
        throw err;
      }
    },
    async updateItem(tableName, key, updateExpression, expressionAttributeValues, expressionAttributeNames) {
      await doc.send(
        new lib.UpdateCommand({
          TableName: tableName,
          Key: key,
          UpdateExpression: updateExpression,
          ExpressionAttributeValues: expressionAttributeValues,
          ExpressionAttributeNames: expressionAttributeNames,
        })
      );
    },
    async queryItems<T extends Record<string, unknown>>(tableName: string, params: {
      indexName?: string;
      keyConditionExpression: string;
      expressionAttributeValues: Record<string, unknown>;
      expressionAttributeNames?: Record<string, string>;
      limit?: number;
    }) {
      const res = await doc.send(
        new lib.QueryCommand({
          TableName: tableName,
          IndexName: params.indexName,
          KeyConditionExpression: params.keyConditionExpression,
          ExpressionAttributeValues: params.expressionAttributeValues,
          ExpressionAttributeNames: params.expressionAttributeNames,
          Limit: params.limit,
        })
      );
      return (res.Items as T[] | undefined) ?? [];
    },
    async scanItems<T extends Record<string, unknown>>(tableName: string, limit = 100) {
      const res = await doc.send(new lib.ScanCommand({ TableName: tableName, Limit: limit }));
      return (res.Items as T[] | undefined) ?? [];
    },
    async deleteItem(tableName: string, key: Record<string, unknown>) {
      await doc.send(new lib.DeleteCommand({ TableName: tableName, Key: key }));
    },
  };
}

export async function createRuntimeIoTDataPort(
  endpoint = process.env.AWS_IOT_DATA_ENDPOINT,
  region = process.env.AWS_REGION ?? 'us-east-1'
): Promise<IoTDataPort> {
  const sdk = await import('@aws-sdk/client-iot-data-plane');

  const client = new sdk.IoTDataPlaneClient({ region, endpoint });
  return {
    async updateThingShadow(thingName, desiredState) {
      await client.send(
        new sdk.UpdateThingShadowCommand({
          thingName,
          payload: Buffer.from(JSON.stringify({ state: { desired: desiredState } }), 'utf-8'),
        })
      );
    },
    async publish(topic, payload) {
      await client.send(
        new sdk.PublishCommand({
          topic,
          qos: 1,
          payload: Buffer.from(JSON.stringify(payload), 'utf-8'),
        })
      );
    },
  };
}

export async function createRuntimeEventBridgePort(
  busName = process.env.EVENT_BUS_NAME ?? 'twinforge-events',
  region = process.env.AWS_REGION ?? 'us-east-1'
): Promise<EventBridgePort> {
  const sdk = await import('@aws-sdk/client-eventbridge');

  const client = new sdk.EventBridgeClient({ region });
  return {
    async putEvent(event) {
      await client.send(
        new sdk.PutEventsCommand({
          Entries: [
            {
              EventBusName: busName,
              Source: event.source,
              DetailType: event.detailType,
              Time: new Date(event.timestamp),
              Detail: JSON.stringify(event.detail),
            },
          ],
        })
      );
    },
  };
}

export async function createRuntimeSiteWisePort(
  region = process.env.AWS_REGION ?? 'us-east-1'
): Promise<SiteWisePort> {
  const sdk = await import('@aws-sdk/client-iotsitewise');

  const client = new sdk.IoTSiteWiseClient({ region });
  return {
    async putAssetPropertyValue({ assetId, propertyId, value, timestampMs }) {
      const propertyValue =
        typeof value === 'number'
          ? { doubleValue: value }
          : typeof value === 'boolean'
          ? { booleanValue: value }
          : { stringValue: value };

      await client.send(
        new sdk.BatchPutAssetPropertyValueCommand({
          entries: [
            {
              entryId: `${assetId}-${propertyId}-${timestampMs}`,
              assetId,
              propertyId,
              propertyValues: [
                {
                  value: propertyValue,
                  timestamp: {
                    timeInSeconds: Math.floor(timestampMs / 1000),
                    offsetInNanos: (timestampMs % 1000) * 1_000_000,
                  },
                },
              ],
            },
          ],
        })
      );
    },
  };
}

export async function createRuntimeWsPort(
  endpoint = process.env.WS_MANAGEMENT_ENDPOINT ?? '',
  region = process.env.AWS_REGION ?? 'us-east-1'
): Promise<ApiGatewayWsPort> {
  const sdk = await import('@aws-sdk/client-apigatewaymanagementapi');

  const client = new sdk.ApiGatewayManagementApiClient({ region, endpoint });
  return {
    async postToConnection(connectionId, data) {
      await client.send(
        new sdk.PostToConnectionCommand({
          ConnectionId: connectionId,
          Data: Buffer.from(JSON.stringify(data), 'utf-8'),
        })
      );
    },
  };
}

export async function createRuntimeLambdaInvokePort(
  region = process.env.AWS_REGION ?? 'us-east-1'
): Promise<LambdaInvokePort> {
  const sdk = await import('@aws-sdk/client-lambda');

  const client = new sdk.LambdaClient({ region });
  return {
    async invokeAsync(functionName, payload = {}) {
      await client.send(
        new sdk.InvokeCommand({
          FunctionName: functionName,
          InvocationType: 'Event',
          Payload: Buffer.from(JSON.stringify(payload), 'utf-8'),
        })
      );
    },
  };
}
