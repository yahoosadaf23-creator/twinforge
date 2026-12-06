import type { TruckMissionRecord, Vec3, ZoneId } from '@twinforge/shared-types';
import {
  createRuntimeDynamoDbPort,
  createRuntimeIoTDataPort,
  getAwsTableConfig,
  type DynamoDbPort,
  type IoTDataPort,
} from '../shared/awsClients';

export interface DispatchTruckInput {
  batchId: string;
  targetZone: ZoneId | 'CHARGING_STATION' | 'LOADING_DOCK';
  route: Vec3[];
  estimatedEnergyPct: number;
  requiresChargeFirst?: boolean;
}

export async function handleDispatchTruck(
  input: DispatchTruckInput,
  deps?: { ddb?: DynamoDbPort; iot?: IoTDataPort }
): Promise<TruckMissionRecord> {
  const cfg = getAwsTableConfig();
  const ddb = deps?.ddb ?? (await createRuntimeDynamoDbPort());
  const iot = deps?.iot ?? (await createRuntimeIoTDataPort());

  const destination = input.requiresChargeFirst ? 'CHARGING_STATION' : input.targetZone;
  const mission: TruckMissionRecord = {
    missionId: `MISSION-${Date.now()}`,
    batchId: input.batchId,
    truckId: 'agv-truck-01',
    targetZone: destination,
    route: input.route,
    estimatedEnergyPct: input.estimatedEnergyPct,
    status: input.requiresChargeFirst ? 'CHARGING_REQUIRED' : 'ACTIVE',
    createdAt: Date.now(),
  };

  await ddb.putItem(cfg.missionsTable, mission as unknown as Record<string, unknown>);
  if (!input.requiresChargeFirst) {
    await ddb.updateItem(
      cfg.batchesTable,
      { batchId: input.batchId },
      'SET #status = :status, dispatchedAt = :dispatchedAt',
      { ':status': 'DISPATCHED', ':dispatchedAt': Date.now() },
      { '#status': 'status' }
    );
  }

  await iot.updateThingShadow('agv-truck-01', {
    missionId: mission.missionId,
    batchId: input.batchId,
    currentDestination: destination,
    activeRoute: input.route,
    mode: 'AUTO',
  });

  await iot.publish('twinforge/commands/agv-truck-01', {
    type: 'TRUCK_DISPATCH',
    target: destination,
    missionId: mission.missionId,
    batchId: input.batchId,
  });

  return mission;
}

export const handler = async (event: DispatchTruckInput) => handleDispatchTruck(event);
