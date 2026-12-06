import type { BatchEntity, BoxColor, ZoneId } from '@twinforge/shared-types';
import {
  createRuntimeDynamoDbPort,
  createRuntimeEventBridgePort,
  getAwsTableConfig,
  type DynamoDbPort,
  type EventBridgePort,
} from '../shared/awsClients';

const COLOR_TO_ZONE: Record<BoxColor, ZoneId> = {
  RED: 'RED_ZONE',
  BLUE: 'BLUE_ZONE',
  GREEN: 'GREEN_ZONE',
  YELLOW: 'YELLOW_ZONE',
};

export interface BatchManagerInput {
  boxId: string;
  detectedColor: BoxColor;
  weightKg?: number;
  maxBatchSize?: number;
}

export interface BatchManagerResult {
  batch: BatchEntity;
  batchReady: boolean;
}

export async function handleBatchFormation(
  input: BatchManagerInput,
  deps?: { ddb?: DynamoDbPort; eb?: EventBridgePort }
): Promise<BatchManagerResult> {
  const cfg = getAwsTableConfig();
  const ddb = deps?.ddb ?? (await createRuntimeDynamoDbPort());
  const eb = deps?.eb ?? (await createRuntimeEventBridgePort());

  const targetZone = COLOR_TO_ZONE[input.detectedColor];
  const maxBatchSize = input.maxBatchSize ?? 4;

  const existing = await ddb.queryItems<BatchEntity & Record<string, unknown>>(cfg.batchesTable, {
    indexName: 'status-color-index',
    keyConditionExpression: '#status = :status AND #color = :color',
    expressionAttributeNames: { '#status': 'status', '#color': 'color' },
    expressionAttributeValues: { ':status': 'FORMING', ':color': input.detectedColor },
    limit: 1,
  });

  let batch: BatchEntity;
  if (existing.length > 0) {
    const current = existing[0];
    const nextBoxIds = current.boxIds.includes(input.boxId)
      ? current.boxIds
      : [...current.boxIds, input.boxId];
    const batchReady = nextBoxIds.length >= maxBatchSize;
    batch = {
      batchId: current.batchId,
      color: current.color,
      targetZone,
      boxIds: nextBoxIds,
      totalWeightKg: current.totalWeightKg + (input.weightKg ?? 12),
      status: batchReady ? 'READY' : 'FORMING',
      createdAt: current.createdAt,
    };
  } else {
    const batchReady = maxBatchSize <= 1;
    batch = {
      batchId: `BATCH-${input.detectedColor}-${Date.now()}`,
      color: input.detectedColor,
      targetZone,
      boxIds: [input.boxId],
      totalWeightKg: input.weightKg ?? 12,
      status: batchReady ? 'READY' : 'FORMING',
      createdAt: Date.now(),
    };
  }

  await ddb.putItem(cfg.batchesTable, batch as unknown as Record<string, unknown>);

  await ddb.updateItem(
    cfg.boxesTable,
    { boxId: input.boxId },
    'SET batchId = :batchId, #status = :status, updatedAt = :updatedAt',
    {
      ':batchId': batch.batchId,
      ':status': 'WAITING_FOR_TRUCK',
      ':updatedAt': Date.now(),
    },
    { '#status': 'status' }
  );

  const batchReady = batch.status === 'READY';
  if (batchReady) {
    await eb.putEvent({
      detailType: 'BatchReady',
      source: 'twinforge.lambda',
      timestamp: Date.now(),
      detail: {
        batchId: batch.batchId,
        color: batch.color,
        targetZone: batch.targetZone,
        boxIds: batch.boxIds,
      },
    });
  }

  return { batch, batchReady };
}

export const handler = async (event: BatchManagerInput) => handleBatchFormation(event);
