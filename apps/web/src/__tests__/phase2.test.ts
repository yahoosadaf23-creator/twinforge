import { beforeEach, describe, expect, it } from 'vitest';
import type { BoxColor, ZoneId } from '@twinforge/shared-types';
import { useFactoryStore } from '../store/useFactoryStore';
import { calculateAStarPath, isRouteBlockedByObstacle } from '../engine/pathfinding/astar';
import { getTruckDestinationCoords } from '../store/factoryLayout';

function runSimSteps(steps: number, dt = 0.05) {
  for (let i = 0; i < steps; i++) {
    useFactoryStore.getState().stepSimulation(dt);
  }
}

describe('TwinForge Phase 2 Autonomous Sorting & A* Truck Engine', () => {
  beforeEach(() => {
    useFactoryStore.getState().resetSimulation();
  });

  it.each<[BoxColor, ZoneId]>([
    ['RED', 'RED_ZONE'],
    ['BLUE', 'BLUE_ZONE'],
    ['GREEN', 'GREEN_ZONE'],
    ['YELLOW', 'YELLOW_ZONE'],
  ])('routes %s box through conveyor, scanner, and truck to %s', (color, expectedZone) => {
    const store = useFactoryStore.getState();
    store.toggleAutoSpawn(); // disable auto-spawn so only our target box runs
    useFactoryStore.setState({ runState: 'RUNNING' });
    useFactoryStore.getState().generateBox(color);

    // Run simulation until delivery completes
    runSimSteps(650, 0.05);

    const state = useFactoryStore.getState();
    expect(state.zones[expectedZone].boxCount).toBe(1);
    expect(state.metrics.totalDelivered).toBe(1);
    expect(state.deliveryHistory[0]?.zoneId).toBe(expectedZone);
    expect(state.boxes.find((b) => b.trueColor === color)?.status).toBe('DELIVERED');
  });

  it('allows the autonomous truck to carry multiple boxes up to capacity and deliver them', () => {
    useFactoryStore.getState().toggleAutoSpawn();
    useFactoryStore.getState().setTruckCapacity(3);
    useFactoryStore.setState({ runState: 'RUNNING' });

    // Spawn 2 boxes with sufficient spacing to avoid intake overlap
    useFactoryStore.getState().generateBox('RED');
    runSimSteps(30, 0.05);
    useFactoryStore.getState().generateBox('BLUE');

    // Run until both reach staging and truck picks up both or delivers both
    runSimSteps(900, 0.05);

    const state = useFactoryStore.getState();
    expect(state.zones.RED_ZONE.boxCount).toBe(1);
    expect(state.zones.BLUE_ZONE.boxCount).toBe(1);
    expect(state.metrics.totalDelivered).toBe(2);
  });

  it('computes A* path avoiding active obstacles and recalculates mid-route', () => {
    const start = getTruckDestinationCoords('LOADING_DOCK');
    const goal = getTruckDestinationCoords('BLUE_ZONE');

    const clearRes = calculateAStarPath(start, goal, []);
    expect(clearRes.reachable).toBe(true);
    expect(clearRes.path.length).toBeGreaterThan(0);

    // Place an active obstacle mid-route (on the second waypoint / main transit lane)
    const targetWp = clearRes.path[Math.min(1, clearRes.path.length - 1)];
    const blockedSpine = [
      { id: 'obs-dynamic', label: 'Dynamic Blocker', position: { ...targetWp }, active: true },
    ];
    expect(isRouteBlockedByObstacle(start, clearRes.path, blockedSpine)).toBe(true);

    const detourRes = calculateAStarPath(start, goal, blockedSpine);
    expect(detourRes.reachable).toBe(true);
    expect(isRouteBlockedByObstacle(start, detourRes.path, blockedSpine)).toBe(false);
  });

  it('automatically sends truck to charging station when battery is low and halts if critically low', () => {
    useFactoryStore.getState().toggleAutoSpawn();
    useFactoryStore.setState({ runState: 'RUNNING' });
    useFactoryStore.getState().setChargingThreshold(30);
    useFactoryStore.getState().setTruckBatteryLevel(22);

    // Run until truck routes to charging station and begins charging
    runSimSteps(300, 0.05);
    const midState = useFactoryStore.getState();
    expect(
      midState.truck.status === 'CHARGING' ||
        midState.truck.currentDestination === 'CHARGING_STATION' ||
        midState.truck.batteryPct > 22
    ).toBe(true);

    // Reset to dock (not plugged into charger) and verify critical battery cutoff (<= 5%)
    useFactoryStore.getState().resetSimulation();
    useFactoryStore.getState().toggleAutoSpawn();
    useFactoryStore.setState({ runState: 'RUNNING' });
    useFactoryStore.getState().setTruckBatteryLevel(4);
    runSimSteps(5, 0.05);
    expect(useFactoryStore.getState().truck.status).toBe('LOW_BATTERY_STOP');
  });

  it('respects storage zone capacity and raises warning when full', () => {
    useFactoryStore.getState().toggleAutoSpawn();
    useFactoryStore.setState((s) => ({
      runState: 'RUNNING',
      zones: {
        ...s.zones,
        GREEN_ZONE: { ...s.zones.GREEN_ZONE, boxCount: s.zones.GREEN_ZONE.capacity },
      },
    }));

    useFactoryStore.getState().generateBox('GREEN');
    runSimSteps(500, 0.05);

    const state = useFactoryStore.getState();
    // Should remain at max capacity, never exceeding it
    expect(state.zones.GREEN_ZONE.boxCount).toBe(state.zones.GREEN_ZONE.capacity);
    expect(state.metrics.totalDelivered).toBe(0);
  });
});
