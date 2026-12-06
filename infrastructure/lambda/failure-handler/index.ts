import type { FaultType } from '@twinforge/shared-types';
import {
  createRuntimeDynamoDbPort,
  createRuntimeIoTDataPort,
  getAwsTableConfig,
  type DynamoDbPort,
  type IoTDataPort,
} from '../shared/awsClients';

export interface FailureHandlerInput {
  source: string;
  faultType: FaultType | 'WORKFLOW_TIMEOUT' | 'UNREACHABLE_ROUTE';
  message: string;
  batchId?: string;
  thingName?: string;
}

export async function handleFailure(
  input: FailureHandlerInput,
  deps?: { ddb?: DynamoDbPort; iot?: IoTDataPort }
): Promise<{ alertId: string; safeStopTriggered: boolean }> {
  const cfg = getAwsTableConfig();
  const ddb = deps?.ddb ?? (await createRuntimeDynamoDbPort());
  const iot = deps?.iot ?? (await createRuntimeIoTDataPort());

  const alertId = `alert-aws-${Date.now()}`;
  await ddb.putItem(cfg.auditTable, {
    auditId: alertId,
    timestamp: Date.now(),
    type: 'FAULT_ALERT',
    source: input.source,
    faultType: input.faultType,
    severity: 'CRITICAL',
    message: input.message,
    batchId: input.batchId ?? null,
    resolved: false,
  });

  if (input.batchId) {
    await ddb.updateItem(
      cfg.batchesTable,
      { batchId: input.batchId },
      'SET #status = :status',
      { ':status': 'FAILED' },
      { '#status': 'status' }
    );
  }

  let safeStopTriggered = false;
  if (input.thingName) {
    await iot.updateThingShadow(input.thingName, {
      status: 'FAULT',
      faultType: input.faultType,
    });
    safeStopTriggered = true;
  }

  return { alertId, safeStopTriggered };
}

export const handler = async (event: FailureHandlerInput) => handleFailure(event);
