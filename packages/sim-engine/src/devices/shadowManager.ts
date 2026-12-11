import type {
  DeviceShadowDocument,
  FactorySnapshot,
  SimulationCommand,
} from '@twinforge/shared-types';

export type ShadowThingName =
  | 'conveyor-main'
  | 'scanner-rgb-01'
  | 'loader-arm-01'
  | 'agv-truck-01';

function extractReportedFromSnapshot(
  snapshot: FactorySnapshot
): Record<ShadowThingName, Record<string, unknown>> {
  return {
    'conveyor-main': {
      status: snapshot.conveyor.status,
      speedMetersPerSec: snapshot.conveyor.speedMetersPerSec,
      motorTempC: snapshot.conveyor.motorTempC,
      boxesProcessed: snapshot.conveyor.boxesProcessed,
    },
    'scanner-rgb-01': {
      status: snapshot.scanner.status,
      sensorMode: snapshot.scanner.sensorMode,
      lastDetectedColor: snapshot.scanner.lastDetectedColor,
      totalScanned: snapshot.scanner.totalScanned,
      totalRejected: snapshot.scanner.totalRejected,
    },
    'loader-arm-01': {
      status: snapshot.loader.status,
      stagingCount: snapshot.loader.stagingCount,
      totalLoaded: snapshot.loader.totalLoaded,
    },
    'agv-truck-01': {
      mode: snapshot.truck.mode,
      status: snapshot.truck.status,
      batteryPct: snapshot.truck.batteryPct,
      chargingThresholdPct: snapshot.truck.chargingThresholdPct,
      loadCapacity: snapshot.truck.loadCapacity,
      headlightsOn: snapshot.truck.headlightsOn,
      currentDestination: snapshot.truck.currentDestination,
      carriedCount: snapshot.truck.carriedBoxIds.length,
    },
  };
}

/**
 * Maintains AWS IoT Core compatible Device Shadow documents (desired / reported / delta)
 * for TwinForge factory assets.
 */
export class DeviceShadowManager {
  private shadows: Record<ShadowThingName, DeviceShadowDocument>;

  constructor(initialSnapshot: FactorySnapshot) {
    const reported = extractReportedFromSnapshot(initialSnapshot);
    const now = Date.now();
    this.shadows = {
      'conveyor-main': {
        thingName: 'conveyor-main',
        desired: {
          status: reported['conveyor-main'].status,
          speedMetersPerSec: reported['conveyor-main'].speedMetersPerSec,
        },
        reported: reported['conveyor-main'],
        delta: {},
        version: 1,
        updatedAt: now,
      },
      'scanner-rgb-01': {
        thingName: 'scanner-rgb-01',
        desired: { status: reported['scanner-rgb-01'].status },
        reported: reported['scanner-rgb-01'],
        delta: {},
        version: 1,
        updatedAt: now,
      },
      'loader-arm-01': {
        thingName: 'loader-arm-01',
        desired: { status: reported['loader-arm-01'].status },
        reported: reported['loader-arm-01'],
        delta: {},
        version: 1,
        updatedAt: now,
      },
      'agv-truck-01': {
        thingName: 'agv-truck-01',
        desired: {
          mode: reported['agv-truck-01'].mode,
          loadCapacity: reported['agv-truck-01'].loadCapacity,
          chargingThresholdPct: reported['agv-truck-01'].chargingThresholdPct,
          headlightsOn: reported['agv-truck-01'].headlightsOn,
        },
        reported: reported['agv-truck-01'],
        delta: {},
        version: 1,
        updatedAt: now,
      },
    };
  }

  getAll(): Record<ShadowThingName, DeviceShadowDocument> {
    return this.shadows;
  }

  get(thingName: ShadowThingName): DeviceShadowDocument {
    return this.shadows[thingName];
  }

  /**
   * Applies an external `desired` shadow update and derives SimulationCommands
   * to reconcile engine state with the desired shadow.
   */
  updateDesired(
    thingName: ShadowThingName,
    desiredPatch: Record<string, unknown>,
    currentSnapshot: FactorySnapshot
  ): { shadow: DeviceShadowDocument; commands: SimulationCommand[] } {
    const current = this.shadows[thingName];
    const nextDesired = { ...current.desired, ...desiredPatch };
    const delta: Record<string, unknown> = {};
    const commands: SimulationCommand[] = [];

    for (const [k, v] of Object.entries(desiredPatch)) {
      if (current.reported[k] !== v) {
        delta[k] = v;
      }
    }

    if (thingName === 'conveyor-main') {
      if (typeof desiredPatch.speedMetersPerSec === 'number') {
        commands.push({ type: 'CONVEYOR_SET_SPEED', speed: desiredPatch.speedMetersPerSec });
      }
      if (
        (desiredPatch.status === 'RUNNING' || desiredPatch.status === 'STOPPED') &&
        currentSnapshot.conveyor.status !== desiredPatch.status
      ) {
        commands.push({ type: 'CONVEYOR_TOGGLE' });
      }
    } else if (thingName === 'scanner-rgb-01') {
      if (
        (desiredPatch.status === 'RUNNING' || desiredPatch.status === 'STOPPED') &&
        currentSnapshot.scanner.status !== desiredPatch.status
      ) {
        commands.push({ type: 'SCANNER_TOGGLE' });
      }
    } else if (thingName === 'loader-arm-01') {
      if (
        (desiredPatch.status === 'RUNNING' || desiredPatch.status === 'STOPPED') &&
        currentSnapshot.loader.status !== desiredPatch.status
      ) {
        commands.push({ type: 'LOADER_TOGGLE' });
      }
    } else if (thingName === 'agv-truck-01') {
      if (desiredPatch.mode === 'AUTO' || desiredPatch.mode === 'MANUAL') {
        commands.push({ type: 'TRUCK_SET_MODE', mode: desiredPatch.mode });
      }
      if (typeof desiredPatch.loadCapacity === 'number') {
        commands.push({ type: 'TRUCK_SET_CAPACITY', capacity: desiredPatch.loadCapacity });
      }
      if (typeof desiredPatch.chargingThresholdPct === 'number') {
        commands.push({
          type: 'TRUCK_SET_CHARGING_THRESHOLD',
          thresholdPct: desiredPatch.chargingThresholdPct,
        });
      }
      if (
        typeof desiredPatch.headlightsOn === 'boolean' &&
        currentSnapshot.truck.headlightsOn !== desiredPatch.headlightsOn
      ) {
        commands.push({ type: 'TRUCK_TOGGLE_HEADLIGHTS' });
      }
      if (typeof desiredPatch.currentDestination === 'string') {
        commands.push({
          type: 'TRUCK_DISPATCH',
          target: desiredPatch.currentDestination as never,
        });
      }
    }

    const updated: DeviceShadowDocument = {
      ...current,
      desired: nextDesired,
      delta,
      version: current.version + 1,
      updatedAt: Date.now(),
    };
    this.shadows[thingName] = updated;
    return { shadow: updated, commands };
  }

  /**
   * Synchronizes `reported` state from live simulation snapshot and clears satisfied deltas.
   */
  reconcileReported(snapshot: FactorySnapshot): void {
    const reportedMap = extractReportedFromSnapshot(snapshot);
    const now = Date.now();

    (Object.keys(this.shadows) as ShadowThingName[]).forEach((thing) => {
      const doc = this.shadows[thing];
      const nextReported = reportedMap[thing];
      const nextDelta: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(doc.desired)) {
        if (nextReported[k] !== undefined && nextReported[k] !== v) {
          nextDelta[k] = v;
        }
      }
      this.shadows[thing] = {
        ...doc,
        reported: nextReported,
        delta: nextDelta,
        updatedAt: now,
      };
    });
  }
}
