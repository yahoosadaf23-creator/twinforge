import { describe, expect, it } from 'vitest';
import type { BoxColor, ZoneId } from '@twinforge/shared-types';
import {
  FactorySimulationEngine,
  calculateAStarPath,
  getTruckDestinationCoords,
  isRouteBlockedByObstacle,
} from '@twinforge/sim-engine';

describe('TwinForge FactorySimulationEngine & A* Navigation', () => {
  it.each<[BoxColor, ZoneId]>([
    ['RED', 'RED_ZONE'],
    ['BLUE', 'BLUE_ZONE'],
    ['GREEN', 'GREEN_ZONE'],
    ['YELLOW', 'YELLOW_ZONE'],
  ])('routes %s box through conveyor, scanner, and AGV truck to %s', (color, expectedZone) => {
    const engine = new FactorySimulationEngine();
    engine.applyCommand({ type: 'SIM_TOGGLE_AUTO_SPAWN' });
    engine.applyCommand({ type: 'BOX_GENERATE', color });
    engine.applyCommand({ type: 'SIM_START' });

    for (let i = 0; i < 650; i++) {
      engine.step(0.05);
    }

    const snap = engine.getSnapshot();
    expect(snap.zones[expectedZone].boxCount).toBe(1);
    expect(snap.metrics.totalDelivered).toBe(1);
    expect(snap.boxes.find((b) => b.trueColor === color)?.status).toBe('DELIVERED');
  });

  it('computes A* detour around dynamic aisle obstacles', () => {
    const start = getTruckDestinationCoords('LOADING_DOCK');
    const goal = getTruckDestinationCoords('BLUE_ZONE');
    const clear = calculateAStarPath(start, goal, []);
    expect(clear.reachable).toBe(true);

    const wp = clear.path[Math.min(1, clear.path.length - 1)];
    const blocked = [{ id: 'obs-1', label: 'Aisle Block', position: { ...wp }, active: true }];
    expect(isRouteBlockedByObstacle(start, clear.path, blocked)).toBe(true);

    const detour = calculateAStarPath(start, goal, blocked);
    expect(detour.reachable).toBe(true);
    expect(isRouteBlockedByObstacle(start, detour.path, blocked)).toBe(false);
  });

  it('halts truck at critical <= 5% battery and routes to charger below threshold', () => {
    const engine = new FactorySimulationEngine();
    engine.applyCommand({ type: 'SIM_TOGGLE_AUTO_SPAWN' });
    engine.applyCommand({ type: 'SIM_START' });
    engine.applyCommand({ type: 'TRUCK_SET_CHARGING_THRESHOLD', thresholdPct: 30 });
    engine.applyCommand({ type: 'TRUCK_SET_BATTERY', batteryPct: 22 });

    for (let i = 0; i < 300; i++) {
      engine.step(0.05);
    }
    const mid = engine.getSnapshot();
    expect(
      mid.truck.status === 'CHARGING' ||
        mid.truck.currentDestination === 'CHARGING_STATION' ||
        mid.truck.batteryPct > 22
    ).toBe(true);

    engine.applyCommand({ type: 'SIM_RESET' });
    engine.applyCommand({ type: 'SIM_TOGGLE_AUTO_SPAWN' });
    engine.applyCommand({ type: 'SIM_START' });
    engine.applyCommand({ type: 'TRUCK_SET_BATTERY', batteryPct: 4 });
    for (let i = 0; i < 5; i++) {
      engine.step(0.05);
    }
    expect(engine.getSnapshot().truck.status).toBe('LOW_BATTERY_STOP');
  });
});
