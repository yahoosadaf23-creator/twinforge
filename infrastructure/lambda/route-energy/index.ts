import type { FactorySnapshot, ObstacleEntity, Vec3, ZoneId } from '@twinforge/shared-types';
import {
  createRuntimeDynamoDbPort,
  getAwsTableConfig,
  type DynamoDbPort,
} from '../shared/awsClients';
import { planAStarRouteAndEnergy, type RouteEnergyPlan } from '../shared/routing';

export interface RouteEnergyInput {
  batchId: string;
  targetZone: ZoneId;
  boxCount: number;
  truckPosition?: Vec3;
  batteryPct?: number;
  chargingThresholdPct?: number;
  obstacles?: ObstacleEntity[];
}

export interface RouteEnergyOutput extends RouteEnergyPlan {
  batchId: string;
  targetZone: ZoneId;
  requiresChargeFirst: boolean;
  chargeRoute?: RouteEnergyPlan;
}

export function evaluateRouteAndEnergy(input: RouteEnergyInput): RouteEnergyOutput {
  const obstacles = input.obstacles ?? [];
  const truckPosition = input.truckPosition ?? { x: 7.5, y: 0, z: -9 };
  const batteryPct = input.batteryPct ?? 100;
  const threshold = input.chargingThresholdPct ?? 25;

  const deliveryPlan = planAStarRouteAndEnergy(
    truckPosition,
    input.targetZone,
    obstacles,
    input.boxCount
  );

  const projectedRemaining = batteryPct - deliveryPlan.estimatedEnergyPct;
  const requiresChargeFirst =
    batteryPct <= threshold || (deliveryPlan.reachable && projectedRemaining < 10);

  if (requiresChargeFirst) {
    const chargeRoute = planAStarRouteAndEnergy(
      truckPosition,
      'CHARGING_STATION',
      obstacles,
      0
    );
    return {
      ...deliveryPlan,
      batchId: input.batchId,
      targetZone: input.targetZone,
      requiresChargeFirst: true,
      chargeRoute,
    };
  }

  return {
    ...deliveryPlan,
    batchId: input.batchId,
    targetZone: input.targetZone,
    requiresChargeFirst: false,
  };
}

export async function handleRouteAndEnergy(
  input: RouteEnergyInput,
  deps?: { ddb?: DynamoDbPort }
): Promise<RouteEnergyOutput> {
  if (input.truckPosition && typeof input.batteryPct === 'number') {
    return evaluateRouteAndEnergy(input);
  }

  const cfg = getAwsTableConfig();
  const ddb = deps?.ddb ?? (await createRuntimeDynamoDbPort());
  const stateDoc = await ddb.getItem<{ snapshot?: FactorySnapshot }>(cfg.stateTable, {
    factoryId: 'twinforge-main',
  });
  const snap = stateDoc?.snapshot;

  return evaluateRouteAndEnergy({
    ...input,
    truckPosition: input.truckPosition ?? snap?.truck.position,
    batteryPct: input.batteryPct ?? snap?.truck.batteryPct,
    chargingThresholdPct: input.chargingThresholdPct ?? snap?.truck.chargingThresholdPct,
    obstacles: input.obstacles ?? snap?.obstacles,
  });
}

export const handler = async (event: RouteEnergyInput) => handleRouteAndEnergy(event);
