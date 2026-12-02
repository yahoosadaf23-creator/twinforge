import type {
  BoxEntity,
  ChargingStationState,
  DeliveryRecord,
  ObstacleEntity,
  StorageZoneState,
  TruckState,
  ZoneId,
} from '@twinforge/shared-types';
import {
  computeTruckCargoWorldPos,
  computeZoneBoxWorldPos,
  getTruckDestinationCoords,
} from '../../store/factoryLayout';
import { calculateAStarPath, isRouteBlockedByObstacle } from '../pathfinding/astar';
import {
  FULL_CHARGE_TARGET_PCT,
  chargeBattery,
  drainBattery,
  isCriticallyLowBattery,
  needsCharging,
} from './batteryManager';
import { hasZoneCapacity, reserveSpaceCount } from './storageManager';

export interface TruckStepResult {
  truck: TruckState;
  boxes: BoxEntity[];
  zones: Record<ZoneId, StorageZoneState>;
  chargingStation: ChargingStationState;
  newDeliveries: DeliveryRecord[];
  energyDeltaKwh: number;
  alertsToRaise: Array<{ source: string; severity: 'INFO' | 'WARNING' | 'CRITICAL'; message: string }>;
}

const LOADING_DOCK_ACTION_SEC = 0.55;
const UNLOAD_ACTION_SEC = 0.55;

function distance2D(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/**
 * Deterministic autonomous and manual truck controller.
 * Handles A* routing, obstacle replanning, multi-box pickup, colour-zone unloading, and battery charging.
 */
export function stepTruckController(params: {
  truck: TruckState;
  boxes: BoxEntity[];
  zones: Record<ZoneId, StorageZoneState>;
  chargingStation: ChargingStationState;
  obstacles: ObstacleEntity[];
  simTimeSec: number;
  dtSec: number;
}): TruckStepResult {
  const truck: TruckState = {
    ...params.truck,
    position: { ...params.truck.position },
    carriedBoxIds: [...params.truck.carriedBoxIds],
    activeRoute: params.truck.activeRoute.map((wp) => ({ ...wp })),
  };
  let boxes = params.boxes.map((b) => ({ ...b, position: { ...b.position } }));
  const zones: Record<ZoneId, StorageZoneState> = {
    RED_ZONE: { ...params.zones.RED_ZONE, deliveredBoxIds: [...params.zones.RED_ZONE.deliveredBoxIds] },
    BLUE_ZONE: { ...params.zones.BLUE_ZONE, deliveredBoxIds: [...params.zones.BLUE_ZONE.deliveredBoxIds] },
    GREEN_ZONE: { ...params.zones.GREEN_ZONE, deliveredBoxIds: [...params.zones.GREEN_ZONE.deliveredBoxIds] },
    YELLOW_ZONE: { ...params.zones.YELLOW_ZONE, deliveredBoxIds: [...params.zones.YELLOW_ZONE.deliveredBoxIds] },
  };
  const chargingStation: ChargingStationState = { ...params.chargingStation };
  const newDeliveries: DeliveryRecord[] = [];
  const alertsToRaise: TruckStepResult['alertsToRaise'] = [];
  let energyDeltaKwh = 0;

  const dockCoords = getTruckDestinationCoords('LOADING_DOCK');
  const chargerCoords = getTruckDestinationCoords('CHARGING_STATION');

  const planRouteTo = (target: ZoneId | 'LOADING_DOCK' | 'CHARGING_STATION'): boolean => {
    const dest = getTruckDestinationCoords(target);
    const result = calculateAStarPath(truck.position, dest, params.obstacles);
    if (!result.reachable) {
      truck.activeRoute = [];
      truck.speed = 0;
      truck.status = 'FAULT';
      alertsToRaise.push({
        source: 'PATHFINDING',
        severity: 'CRITICAL',
        message: `No A* path available to ${target} — warehouse aisle blocked.`,
      });
      return false;
    }
    truck.currentDestination = target;
    truck.activeRoute = result.path;
    return true;
  };

  // 1. Critical battery cutoff check
  if (truck.status !== 'CHARGING' && isCriticallyLowBattery(truck)) {
    if (truck.status !== 'LOW_BATTERY_STOP') {
      truck.status = 'LOW_BATTERY_STOP';
      truck.speed = 0;
      truck.activeRoute = [];
      alertsToRaise.push({
        source: truck.name,
        severity: 'CRITICAL',
        message: `Battery critically low (${truck.batteryPct.toFixed(1)}%). Truck halted safely.`,
      });
    }
    return { truck, boxes, zones, chargingStation, newDeliveries, energyDeltaKwh, alertsToRaise };
  }

  // 2. Paused / Fault state stays put
  if (truck.status === 'PAUSED' || truck.status === 'FAULT' || truck.status === 'LOW_BATTERY_STOP') {
    truck.speed = 0;
    return { truck, boxes, zones, chargingStation, newDeliveries, energyDeltaKwh, alertsToRaise };
  }

  // 3. Charging behavior
  if (truck.status === 'CHARGING') {
    truck.speed = 0;
    chargingStation.isOccupied = true;
    chargingStation.status = 'CHARGING';
    truck.batteryPct = chargeBattery(truck.batteryPct, params.dtSec);

    if (truck.mode === 'AUTO' && truck.batteryPct >= FULL_CHARGE_TARGET_PCT) {
      chargingStation.isOccupied = false;
      chargingStation.status = 'READY';
      if (planRouteTo('LOADING_DOCK')) {
        truck.status = 'RETURNING';
      }
    }
    return { truck, boxes, zones, chargingStation, newDeliveries, energyDeltaKwh, alertsToRaise };
  }

  // 4. Obstacle detection & dynamic A* rerouting while driving
  if (
    truck.activeRoute.length > 0 &&
    isRouteBlockedByObstacle(truck.position, truck.activeRoute, params.obstacles) &&
    truck.currentDestination
  ) {
    const dest = truck.currentDestination;
    const prevFirst = truck.activeRoute[0];
    if (planRouteTo(dest)) {
      const nextFirst = truck.activeRoute[0];
      if (!prevFirst || !nextFirst || prevFirst.x !== nextFirst.x || prevFirst.z !== nextFirst.z) {
        alertsToRaise.push({
          source: 'PATHFINDING',
          severity: 'WARNING',
          message: `Obstacle detected on aisle; recalculated A* route to ${dest}.`,
        });
      }
    }
  }

  // 5. Follow active A* route if waypoints remain
  if (truck.activeRoute.length > 0) {
    chargingStation.isOccupied = false;
    chargingStation.status = 'READY';

    const target = truck.activeRoute[0];
    const dx = target.x - truck.position.x;
    const dz = target.z - truck.position.z;
    const dist = Math.hypot(dx, dz);
    const stepDist = truck.maxSpeed * params.dtSec;

    let movedDist = 0;
    if (dist <= stepDist + 0.08) {
      movedDist = dist;
      truck.position.x = target.x;
      truck.position.z = target.z;
      truck.activeRoute.shift();
    } else {
      movedDist = stepDist;
      const dirX = dx / dist;
      const dirZ = dz / dist;
      truck.position.x += dirX * stepDist;
      truck.position.z += dirZ * stepDist;
      truck.rotationY = Math.atan2(dirX, dirZ);
      truck.speed = truck.maxSpeed;
      truck.wheelRotation = (truck.wheelRotation + stepDist * 2.2) % (Math.PI * 2);
    }

    truck.totalDistanceMeters = Number((truck.totalDistanceMeters + movedDist).toFixed(2));
    const batteryUpdate = drainBattery(
      truck.batteryPct,
      movedDist,
      truck.carriedBoxIds.length,
      params.dtSec
    );
    truck.batteryPct = batteryUpdate.nextBatteryPct;
    energyDeltaKwh += batteryUpdate.energyDeltaKwh;

    // Arrived at destination!
    if (truck.activeRoute.length === 0) {
      truck.speed = 0;
      if (truck.currentDestination === 'CHARGING_STATION') {
        truck.status = 'CHARGING';
        chargingStation.isOccupied = true;
        chargingStation.status = 'CHARGING';
      } else if (
        truck.currentDestination &&
        truck.currentDestination !== 'LOADING_DOCK' &&
        truck.carriedBoxIds.length > 0
      ) {
        truck.status = 'UNLOADING';
        truck.stateTimerSec = UNLOAD_ACTION_SEC;
      } else {
        truck.status = 'IDLE';
      }
    }
  } else {
    // 6. Stationary state transitions (IDLE / LOADING / UNLOADING)
    truck.speed = 0;

    if (truck.status === 'LOADING') {
      truck.stateTimerSec -= params.dtSec;
      if (truck.stateTimerSec <= 0) {
        // Load waiting boxes up to capacity where destination zone still has room
        const pendingByZone: Record<ZoneId, number> = {
          RED_ZONE: 0,
          BLUE_ZONE: 0,
          GREEN_ZONE: 0,
          YELLOW_ZONE: 0,
        };
        for (const id of truck.carriedBoxIds) {
          const carried = boxes.find((b) => b.id === id);
          if (carried?.destinationZone && carried.destinationZone !== 'REJECTION_AREA') {
            pendingByZone[carried.destinationZone] += 1;
          }
        }

        const loadedIds = [...truck.carriedBoxIds];
        boxes = boxes.map((box) => {
          if (
            loadedIds.length < truck.loadCapacity &&
            box.status === 'WAITING_FOR_TRUCK' &&
            box.destinationZone &&
            box.destinationZone !== 'REJECTION_AREA'
          ) {
            const zId = box.destinationZone;
            if (reserveSpaceCount(zones, zId, pendingByZone[zId]) > 0) {
              pendingByZone[zId] += 1;
              loadedIds.push(box.id);
              return { ...box, status: 'IN_TRANSIT' as const };
            }
          }
          return box;
        });

        truck.carriedBoxIds = loadedIds;

        if (truck.carriedBoxIds.length > 0 && truck.mode === 'AUTO') {
          const firstBox = boxes.find((b) => b.id === truck.carriedBoxIds[0]);
          const nextZone = firstBox?.destinationZone;
          if (nextZone && nextZone !== 'REJECTION_AREA' && planRouteTo(nextZone)) {
            truck.status = 'MOVING_TO_ZONE';
          } else {
            truck.status = 'IDLE';
          }
        } else {
          truck.status = 'IDLE';
        }
      }
    } else if (truck.status === 'UNLOADING') {
      truck.stateTimerSec -= params.dtSec;
      if (truck.stateTimerSec <= 0) {
        const currentZoneId =
          truck.currentDestination &&
          truck.currentDestination !== 'LOADING_DOCK' &&
          truck.currentDestination !== 'CHARGING_STATION'
            ? truck.currentDestination
            : null;

        if (currentZoneId) {
          const remainingIds: string[] = [];
          for (const boxId of truck.carriedBoxIds) {
            const boxIdx = boxes.findIndex((b) => b.id === boxId);
            if (boxIdx === -1) continue;
            const box = boxes[boxIdx];

            if (box.destinationZone === currentZoneId && hasZoneCapacity(zones[currentZoneId])) {
              const slotIdx = zones[currentZoneId].boxCount;
              zones[currentZoneId].boxCount += 1;
              zones[currentZoneId].deliveredBoxIds.push(box.id);

              boxes[boxIdx] = {
                ...box,
                status: 'DELIVERED',
                deliveredSimSec: params.simTimeSec,
                position: computeZoneBoxWorldPos(currentZoneId, slotIdx),
              };

              newDeliveries.push({
                boxId: box.id,
                color: zones[currentZoneId].color,
                zoneId: currentZoneId,
                deliveredAtSimSec: params.simTimeSec,
                deliveryTimeSec: Math.max(0.1, Number((params.simTimeSec - box.createdSimSec).toFixed(2))),
                weightKg: box.weightKg,
              });
            } else {
              if (box.destinationZone === currentZoneId && !hasZoneCapacity(zones[currentZoneId])) {
                alertsToRaise.push({
                  source: zones[currentZoneId].name,
                  severity: 'WARNING',
                  message: `${zones[currentZoneId].name} is at full capacity (${zones[currentZoneId].capacity}/${zones[currentZoneId].capacity}).`,
                });
              }
              remainingIds.push(boxId);
            }
          }
          truck.carriedBoxIds = remainingIds;
        }

        if (truck.mode === 'AUTO') {
          if (truck.carriedBoxIds.length > 0) {
            const nextBox = boxes.find((b) => b.id === truck.carriedBoxIds[0]);
            const nextZone = nextBox?.destinationZone;
            if (
              nextZone &&
              nextZone !== 'REJECTION_AREA' &&
              hasZoneCapacity(zones[nextZone]) &&
              planRouteTo(nextZone)
            ) {
              truck.status = 'MOVING_TO_ZONE';
            } else {
              truck.status = 'IDLE';
            }
          } else if (needsCharging(truck)) {
            if (planRouteTo('CHARGING_STATION')) {
              truck.status = 'RETURNING';
            }
          } else if (distance2D(truck.position, dockCoords) > 0.6) {
            if (planRouteTo('LOADING_DOCK')) {
              truck.status = 'RETURNING';
            }
          } else {
            truck.status = 'IDLE';
          }
        } else {
          truck.status = 'IDLE';
        }
      }
    } else if (truck.status === 'IDLE' && truck.mode === 'AUTO') {
      // Auto mode decision loop when idle
      if (needsCharging(truck) && truck.carriedBoxIds.length === 0) {
        if (distance2D(truck.position, chargerCoords) <= 0.6) {
          truck.status = 'CHARGING';
        } else if (planRouteTo('CHARGING_STATION')) {
          truck.status = 'RETURNING';
        }
      } else if (truck.carriedBoxIds.length > 0) {
        const firstBox = boxes.find((b) => b.id === truck.carriedBoxIds[0]);
        const nextZone = firstBox?.destinationZone;
        if (
          nextZone &&
          nextZone !== 'REJECTION_AREA' &&
          hasZoneCapacity(zones[nextZone]) &&
          planRouteTo(nextZone)
        ) {
          truck.status = 'MOVING_TO_ZONE';
        }
      } else {
        const hasDeliverableWaiting = boxes.some(
          (b) =>
            b.status === 'WAITING_FOR_TRUCK' &&
            b.destinationZone &&
            b.destinationZone !== 'REJECTION_AREA' &&
            hasZoneCapacity(zones[b.destinationZone])
        );

        if (hasDeliverableWaiting) {
          if (distance2D(truck.position, dockCoords) <= 0.65) {
            truck.status = 'LOADING';
            truck.stateTimerSec = LOADING_DOCK_ACTION_SEC;
          } else if (planRouteTo('LOADING_DOCK')) {
            truck.status = 'RETURNING';
          }
        } else if (distance2D(truck.position, dockCoords) > 0.65) {
          if (planRouteTo('LOADING_DOCK')) {
            truck.status = 'RETURNING';
          }
        }
      }
    }
  }

  // 7. Keep all carried boxes visually locked to the truck cargo bed
  truck.carriedBoxIds.forEach((boxId, slotIdx) => {
    const idx = boxes.findIndex((b) => b.id === boxId);
    if (idx !== -1) {
      boxes[idx] = {
        ...boxes[idx],
        status: 'IN_TRANSIT',
        position: computeTruckCargoWorldPos(truck.position, truck.rotationY, slotIdx),
      };
    }
  });

  return {
    truck,
    boxes,
    zones,
    chargingStation,
    newDeliveries,
    energyDeltaKwh,
    alertsToRaise,
  };
}
