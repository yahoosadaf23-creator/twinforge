import { beforeEach, describe, expect, it } from 'vitest';
import { useFactoryStore } from '../store/useFactoryStore';
import { SeededRng, simulateRgbScan } from '../services/seededRng';

describe('TwinForge Phase 1 Simulation Store', () => {
  beforeEach(() => {
    useFactoryStore.getState().resetSimulation();
  });

  it('starts, pauses, resumes, and resets simulation state cleanly', () => {
    const store = useFactoryStore.getState();
    expect(store.runState).toBe('IDLE');

    store.startSimulation();
    expect(useFactoryStore.getState().runState).toBe('RUNNING');
    expect(useFactoryStore.getState().boxes.length).toBe(1);

    // Advance simulation a few frames
    for (let i = 0; i < 10; i++) {
      useFactoryStore.getState().stepSimulation(0.05);
    }
    const pausedTime = useFactoryStore.getState().simTimeSec;
    expect(pausedTime).toBeGreaterThan(0);

    useFactoryStore.getState().pauseSimulation();
    expect(useFactoryStore.getState().runState).toBe('PAUSED');
    // Stepping while paused must not advance time
    useFactoryStore.getState().stepSimulation(0.5);
    expect(useFactoryStore.getState().simTimeSec).toBe(pausedTime);

    useFactoryStore.getState().resumeSimulation();
    expect(useFactoryStore.getState().runState).toBe('RUNNING');

    useFactoryStore.getState().resetSimulation();
    expect(useFactoryStore.getState().runState).toBe('IDLE');
    expect(useFactoryStore.getState().simTimeSec).toBe(0);
    expect(useFactoryStore.getState().boxes.length).toBe(0);
  });

  it('moves a generated box through the RGB scanner to the staging dock', () => {
    useFactoryStore.getState().startSimulation();
    // Run enough simulation steps for box 1 to traverse the 14m conveyor at 2.2 m/s
    for (let i = 0; i < 200; i++) {
      useFactoryStore.getState().stepSimulation(0.05);
    }

    const state = useFactoryStore.getState();
    expect(state.scanner.totalScanned).toBeGreaterThanOrEqual(1);
    expect(state.conveyor.boxesProcessed).toBeGreaterThanOrEqual(1);
    expect(state.boxes.some((b) => b.status === 'WAITING_FOR_TRUCK')).toBe(true);
  });

  it('produces reproducible RGB sensor outputs with SeededRng', () => {
    const r1 = simulateRgbScan(new SeededRng(42), 'BLUE');
    const r2 = simulateRgbScan(new SeededRng(42), 'BLUE');
    expect(r1).toEqual(r2);
    expect(r1.detectedColor).toBe('BLUE');
  });

  it('toggles machine states and updates truck preview route', () => {
    useFactoryStore.getState().toggleConveyor();
    expect(useFactoryStore.getState().conveyor.status).toBe('STOPPED');

    useFactoryStore.getState().dispatchTruckPreview('RED_ZONE');
    const truck = useFactoryStore.getState().truck;
    expect(truck.currentDestination).toBe('RED_ZONE');
    expect(truck.activeRoute.length).toBeGreaterThan(0);
  });
});
