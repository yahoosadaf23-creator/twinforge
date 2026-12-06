import type { FactorySnapshot } from '@twinforge/shared-types';
import {
  createRuntimeDynamoDbPort,
  getAwsTableConfig,
  type DynamoDbPort,
} from '../shared/awsClients';

export interface TwinMakerConnectorEvent {
  entityId: string;
  componentName: string;
  selectedProperties: string[];
}

export async function handleTwinMakerQuery(
  event: TwinMakerConnectorEvent,
  deps?: { ddb?: DynamoDbPort }
): Promise<{ propertyValues: Record<string, unknown> }> {
  const cfg = getAwsTableConfig();
  const ddb = deps?.ddb ?? (await createRuntimeDynamoDbPort());

  const stateDoc = await ddb.getItem<{ snapshot?: FactorySnapshot }>(cfg.stateTable, {
    factoryId: 'twinforge-main',
  });
  const snap = stateDoc?.snapshot;

  if (!snap) {
    return { propertyValues: {} };
  }

  const propertyValues: Record<string, unknown> = {};
  if (event.entityId === 'conveyor-main') {
    propertyValues.status = snap.conveyor.status;
    propertyValues.speedMetersPerSec = snap.conveyor.speedMetersPerSec;
    propertyValues.motorTempC = snap.conveyor.motorTempC;
    propertyValues.boxesProcessed = snap.conveyor.boxesProcessed;
  } else if (event.entityId === 'agv-truck-01') {
    propertyValues.status = snap.truck.status;
    propertyValues.batteryPct = snap.truck.batteryPct;
    propertyValues.currentDestination = snap.truck.currentDestination;
    propertyValues.carriedBoxCount = snap.truck.carriedBoxIds.length;
  } else if (event.entityId === 'scanner-rgb-01') {
    propertyValues.status = snap.scanner.status;
    propertyValues.lastDetectedColor = snap.scanner.lastDetectedColor;
    propertyValues.totalScanned = snap.scanner.totalScanned;
    propertyValues.totalRejected = snap.scanner.totalRejected;
  } else {
    propertyValues.runState = snap.runState;
    propertyValues.totalDelivered = snap.metrics.totalDelivered;
    propertyValues.sortingAccuracyPct = snap.metrics.sortingAccuracyPct;
  }

  return { propertyValues };
}

export const handler = async (event: TwinMakerConnectorEvent) => handleTwinMakerQuery(event);
