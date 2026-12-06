import type { ObstacleEntity, Vec3, ZoneId } from '@twinforge/shared-types';
import { calculateAStarPath, getTruckDestinationCoords } from '@twinforge/sim-engine';

export interface RouteEnergyPlan {
  reachable: boolean;
  route: Vec3[];
  distanceMeters: number;
  estimatedEnergyPct: number;
  estimatedEnergyKwh: number;
}

export function planAStarRouteAndEnergy(
  start: Vec3,
  target: ZoneId | 'LOADING_DOCK' | 'CHARGING_STATION',
  obstacles: ObstacleEntity[],
  payloadBoxCount = 1
): RouteEnergyPlan {
  const goalPos = getTruckDestinationCoords(target);
  const astar = calculateAStarPath(start, goalPos, obstacles);

  if (!astar.reachable) {
    return {
      reachable: false,
      route: [],
      distanceMeters: 0,
      estimatedEnergyPct: 0,
      estimatedEnergyKwh: 0,
    };
  }

  let distanceMeters = 0;
  let prev = start;
  for (const wp of astar.path) {
    distanceMeters += Math.hypot(wp.x - prev.x, wp.z - prev.z);
    prev = wp;
  }

  const loadFactor = 1 + payloadBoxCount * 0.08;
  const estimatedEnergyPct = Number((distanceMeters * 0.28 * loadFactor).toFixed(2));
  const estimatedEnergyKwh = Number((estimatedEnergyPct * 0.045).toFixed(3));

  return {
    reachable: true,
    route: astar.path,
    distanceMeters: Number(distanceMeters.toFixed(2)),
    estimatedEnergyPct,
    estimatedEnergyKwh,
  };
}
