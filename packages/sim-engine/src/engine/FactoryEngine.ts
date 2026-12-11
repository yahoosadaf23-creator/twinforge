import type {
  BoxColor,
  BoxEntity,
  ColorDistribution,
  ConveyorState,
  DeliveryRecord,
  FactoryAlert,
  FactoryMetrics,
  FactorySnapshot,
  LoaderState,
  ScannerState,
  SimulationCommand,
  SimulationRunState,
  StorageZoneState,
  TelemetrySample,
  TruckState,
  ZoneId,
} from '@twinforge/shared-types';
import {
  CHARGING_STATION_POS,
  COLOR_TO_ZONE,
  CONTROL_STATION_POS,
  CONVEYOR_GEOMETRY,
  INITIAL_OBSTACLES,
  REJECTION_AREA_POS,
  STAGING_DOCK_POS,
  STORAGE_ZONE_CONFIG,
  TRUCK_DOCK_POS,
  computeTruckCargoWorldPos,
  computeZoneBoxWorldPos,
  conveyorProgressToX,
  getTruckDestinationCoords,
} from '../factoryLayout';
import { SeededRng, pickWeightedColor, simulateRgbScan } from '../seededRng';
import { calculateAStarPath } from '../pathfinding/astar';
import { stepTruckController } from '../devices/truckController';
import { hasZoneCapacity } from '../devices/storageManager';

export interface EngineDomainEvent {
  eventType:
    | 'SIM_STATE_CHANGED'
    | 'BOX_CREATED'
    | 'BOX_SCANNED'
    | 'BOX_REJECTED'
    | 'BOX_DELIVERED'
    | 'FAULT_RAISED'
    | 'SHADOW_SYNC';
  source: string;
  timestamp: number;
  payload: Record<string, unknown>;
}

const DEFAULT_SEED = 202604;
const DEFAULT_COLOR_DIST: ColorDistribution = { RED: 25, BLUE: 25, GREEN: 25, YELLOW: 25 };

function createInitialZones(): Record<ZoneId, StorageZoneState> {
  const map = {} as Record<ZoneId, StorageZoneState>;
  for (const cfg of STORAGE_ZONE_CONFIG) {
    map[cfg.id] = {
      id: cfg.id,
      name: cfg.name,
      color: cfg.color,
      position: { ...cfg.position },
      capacity: cfg.capacity,
      boxCount: 0,
      deliveredBoxIds: [],
    };
  }
  return map;
}

function createInitialTruck(): TruckState {
  return {
    id: 'agv-truck-01',
    name: 'AGV-Titan 01',
    mode: 'AUTO',
    status: 'IDLE',
    position: { ...TRUCK_DOCK_POS },
    rotationY: 0,
    speed: 0,
    maxSpeed: 5.0,
    batteryPct: 94,
    chargingThresholdPct: 25,
    loadCapacity: 4,
    carriedBoxIds: [],
    currentDestination: null,
    activeRoute: [],
    headlightsOn: true,
    wheelRotation: 0,
    totalDistanceMeters: 0,
    stateTimerSec: 0,
  };
}

function createInitialConveyor(): ConveyorState {
  return {
    id: 'conveyor-main',
    name: 'Main Sorting Conveyor',
    status: 'RUNNING',
    speedMetersPerSec: 2.2,
    motorTempC: 34.5,
    boxesProcessed: 0,
    beltOffset: 0,
  };
}

function createInitialScanner(): ScannerState {
  return {
    id: 'scanner-rgb-01',
    name: 'Optical RGB Scanner Gantry',
    status: 'RUNNING',
    sensorMode: 'SIMULATED_RGB',
    lastDetectedColor: null,
    lastRgb: null,
    lastConfidence: null,
    totalScanned: 0,
    totalRejected: 0,
    activeScanFlash: 0,
  };
}

function createInitialLoader(): LoaderState {
  return {
    id: 'loader-arm-01',
    name: 'Automated Loading Arm',
    status: 'RUNNING',
    armExtension: 0,
    stagingCount: 0,
    totalLoaded: 0,
  };
}

function createInitialMetrics(): FactoryMetrics {
  return {
    totalGenerated: 0,
    totalSorted: 0,
    totalDelivered: 0,
    totalRejected: 0,
    inTransitCount: 0,
    sortingAccuracyPct: 100,
    averageDeliveryTimeSec: 0,
    energyConsumedKwh: 0,
    truckUtilizationPct: 0,
  };
}

/**
 * Pure deterministic headless factory simulation engine.
 * Used identically by the Node.js simulator service (Phase 4+) and tests.
 */
export class FactorySimulationEngine {
  private rng = new SeededRng(DEFAULT_SEED);
  private alertSeq = 1;
  private boxCounter = 0;
  private spawnAccumulatorSec = 0;
  private lastSampleSimSec = -1;
  private truckActiveTimeSec = 0;
  private listeners = new Set<(event: EngineDomainEvent) => void>();

  private state: FactorySnapshot = this.buildInitialSnapshot();

  private buildInitialSnapshot(): FactorySnapshot {
    return {
      runState: 'IDLE',
      speedMultiplier: 1,
      simTimeSec: 0,
      seed: DEFAULT_SEED,
      autoSpawnEnabled: true,
      spawnIntervalSec: 3.5,
      colorDistribution: { ...DEFAULT_COLOR_DIST },
      conveyor: createInitialConveyor(),
      scanner: createInitialScanner(),
      loader: createInitialLoader(),
      truck: createInitialTruck(),
      zones: createInitialZones(),
      chargingStation: {
        id: 'charger-01',
        name: 'Inductive AGV Charging Bay',
        position: { ...CHARGING_STATION_POS },
        isOccupied: false,
        outputKw: 22,
        status: 'READY',
      },
      controlStation: {
        id: 'control-booth-01',
        name: 'Factory Control & Monitoring Booth',
        position: { ...CONTROL_STATION_POS },
        activeOperators: 1,
        telemetryRateHz: 1,
      },
      boxes: [],
      obstacles: INITIAL_OBSTACLES.map((o) => ({ ...o, position: { ...o.position } })),
      deliveryHistory: [],
      telemetryHistory: [],
      alerts: [
        this.createAlert('SYSTEM', 'INFO', 'TwinForge Headless Simulator initialized.'),
      ],
      metrics: createInitialMetrics(),
    };
  }

  private createAlert(
    source: string,
    severity: FactoryAlert['severity'],
    message: string
  ): FactoryAlert {
    return {
      id: `sim-alert-${this.alertSeq++}`,
      timestamp: Date.now(),
      source,
      severity,
      message,
      resolved: false,
    };
  }

  private emit(event: EngineDomainEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  onEvent(listener: (event: EngineDomainEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getSnapshot(): FactorySnapshot {
    return this.state;
  }

  /**
   * Restores engine state from a persisted DynamoDB snapshot across serverless Lambda chunks.
   */
  hydrateSnapshot(snapshot: FactorySnapshot): void {
    this.state = {
      ...snapshot,
      boxes: snapshot.boxes.map((b) => ({
        ...b,
        position: { ...b.position },
        sampledRgb: b.sampledRgb ? { ...b.sampledRgb } : null,
      })),
      obstacles: snapshot.obstacles.map((o) => ({ ...o, position: { ...o.position } })),
      deliveryHistory: [...snapshot.deliveryHistory],
      telemetryHistory: [...snapshot.telemetryHistory],
      alerts: [...snapshot.alerts],
    };

    let maxBoxNum = this.state.metrics.totalGenerated ?? 0;
    for (const b of this.state.boxes) {
      const m = /^BOX-(\d+)$/.exec(b.id);
      if (m) maxBoxNum = Math.max(maxBoxNum, Number(m[1]));
    }
    for (const d of this.state.deliveryHistory) {
      const m = /^BOX-(\d+)$/.exec(d.boxId);
      if (m) maxBoxNum = Math.max(maxBoxNum, Number(m[1]));
    }
    this.boxCounter = maxBoxNum;

    let maxAlertNum = 0;
    for (const a of this.state.alerts) {
      const m = /^sim-alert-(\d+)$/.exec(a.id);
      if (m) maxAlertNum = Math.max(maxAlertNum, Number(m[1]));
    }
    this.alertSeq = maxAlertNum + 1;
    this.lastSampleSimSec = Math.floor(this.state.simTimeSec);
    this.rng = new SeededRng((this.state.seed || DEFAULT_SEED) + Math.floor(this.state.simTimeSec * 10));
  }

  setRunState(runState: SimulationRunState): void {
    this.state = { ...this.state, runState };
  }

  generateBox(forcedColor?: BoxColor): void {
    const intakeBlocked = this.state.boxes.some(
      (b) => (b.status === 'ON_CONVEYOR' || b.status === 'CREATED') && b.conveyorProgress < 0.14
    );
    if (intakeBlocked && !forcedColor) return;

    this.boxCounter += 1;
    const trueColor = forcedColor ?? pickWeightedColor(this.rng, this.state.colorDistribution);
    const weightKg = Math.round(this.rng.range(4.2, 18.8) * 10) / 10;

    const newBox: BoxEntity = {
      id: `BOX-${String(this.boxCounter).padStart(4, '0')}`,
      trueColor,
      detectedColor: null,
      sampledRgb: null,
      confidence: null,
      weightKg,
      createdAt: Date.now(),
      createdSimSec: this.state.simTimeSec,
      position: { x: conveyorProgressToX(0), y: CONVEYOR_GEOMETRY.beltY + 0.34, z: CONVEYOR_GEOMETRY.z },
      conveyorProgress: 0,
      status: 'ON_CONVEYOR',
      destinationZone: null,
      rescanAttempts: 0,
    };

    const rejected = this.state.boxes.filter((b) => b.status === 'REJECTED');
    let baseBoxes = this.state.boxes;
    if (rejected.length > 12) {
      const oldestRejectedId = rejected[0].id;
      baseBoxes = this.state.boxes.filter((b) => b.id !== oldestRejectedId);
    }

    this.state = {
      ...this.state,
      boxes: [...baseBoxes, newBox],
      metrics: {
        ...this.state.metrics,
        totalGenerated: this.state.metrics.totalGenerated + 1,
      },
    };

    this.emit({
      eventType: 'BOX_CREATED',
      source: 'BOX_GENERATOR',
      timestamp: Date.now(),
      payload: { id: newBox.id, color: trueColor, weightKg },
    });
  }

  step(rawDtSec: number): void {
    if (this.state.runState !== 'RUNNING') return;

    const dt = Math.min(rawDtSec, 0.05) * this.state.speedMultiplier;
    const nextSimTime = this.state.simTimeSec + dt;

    this.spawnAccumulatorSec += dt;
    let shouldSpawn = false;
    if (
      this.state.autoSpawnEnabled &&
      this.state.conveyor.status === 'RUNNING' &&
      this.spawnAccumulatorSec >= this.state.spawnIntervalSec
    ) {
      this.spawnAccumulatorSec = 0;
      shouldSpawn = true;
    }

    const conv = { ...this.state.conveyor };
    if (conv.status === 'RUNNING') {
      conv.beltOffset = (conv.beltOffset + conv.speedMetersPerSec * dt) % 1.0;
      const targetTemp = 36 + conv.speedMetersPerSec * 4.2;
      conv.motorTempC = Number(
        (conv.motorTempC + (targetTemp - conv.motorTempC) * Math.min(1, dt * 0.4)).toFixed(1)
      );
    } else {
      conv.motorTempC = Number(
        (conv.motorTempC + (25.0 - conv.motorTempC) * Math.min(1, dt * 0.3)).toFixed(1)
      );
    }

    const scanner = { ...this.state.scanner };
    scanner.activeScanFlash = Math.max(0, scanner.activeScanFlash - dt * 2.4);

    const loader = { ...this.state.loader };
    loader.armExtension = Math.max(0, loader.armExtension - dt * 2.0);

    let boxesProcessedDelta = 0;
    let totalLoadedDelta = 0;
    let totalSortedDelta = 0;
    let totalRejectedDelta = 0;
    let waitingCount = 0;
    let rejectedCount = 0;

    const conveyorBoxes = this.state.boxes.map((box) => {
      if (box.status === 'WAITING_FOR_TRUCK') {
        const idx = waitingCount++;
        const col = idx % 3;
        const row = Math.floor(idx / 3) % 3;
        return {
          ...box,
          position: {
            x: STAGING_DOCK_POS.x + col * 0.78,
            y: STAGING_DOCK_POS.y + Math.floor(idx / 9) * 0.65,
            z: STAGING_DOCK_POS.z - 0.75 + row * 0.75,
          },
        };
      }

      if (box.status === 'REJECTED') {
        const idx = rejectedCount++;
        return {
          ...box,
          position: {
            x: REJECTION_AREA_POS.x - 0.6 + (idx % 3) * 0.65,
            y: REJECTION_AREA_POS.y,
            z: REJECTION_AREA_POS.z - Math.floor(idx / 3) * 0.65,
          },
        };
      }

      if (box.status !== 'ON_CONVEYOR' && box.status !== 'SCANNED' && box.status !== 'RESCANNING') {
        return box;
      }
      if (conv.status !== 'RUNNING') return box;

      const progressStep = (conv.speedMetersPerSec * dt) / CONVEYOR_GEOMETRY.length;
      const nextProgress = Math.min(1, box.conveyorProgress + progressStep);
      const nextBox: BoxEntity = {
        ...box,
        conveyorProgress: nextProgress,
        position: {
          x: conveyorProgressToX(nextProgress),
          y: CONVEYOR_GEOMETRY.beltY + 0.34,
          z: CONVEYOR_GEOMETRY.z,
        },
      };

      if (
        (nextBox.status === 'ON_CONVEYOR' || nextBox.status === 'RESCANNING') &&
        box.conveyorProgress < CONVEYOR_GEOMETRY.scannerProgress &&
        nextProgress >= CONVEYOR_GEOMETRY.scannerProgress &&
        scanner.status === 'RUNNING'
      ) {
        const scan = simulateRgbScan(this.rng, nextBox.trueColor, nextBox.rescanAttempts);
        scanner.lastDetectedColor = scan.detectedColor;
        scanner.lastRgb = scan.rgb;
        scanner.lastConfidence = scan.confidence;
        scanner.totalScanned += 1;
        scanner.activeScanFlash = 1.0;

        nextBox.detectedColor = scan.detectedColor;
        nextBox.sampledRgb = scan.rgb;
        nextBox.confidence = scan.confidence;

        if (scan.detectedColor === 'UNKNOWN' || scan.confidence < 0.6) {
          if (nextBox.rescanAttempts === 0) {
            nextBox.status = 'RESCANNING';
            nextBox.rescanAttempts = 1;
            nextBox.conveyorProgress = 0.36;
            nextBox.position.x = conveyorProgressToX(0.36);
          } else {
            nextBox.status = 'REJECTED';
            nextBox.destinationZone = 'REJECTION_AREA';
            scanner.totalRejected += 1;
            totalRejectedDelta += 1;
            this.emit({
              eventType: 'BOX_REJECTED',
              source: scanner.id,
              timestamp: Date.now(),
              payload: { boxId: nextBox.id, confidence: scan.confidence },
            });
          }
        } else if (scan.confidence < 0.8 && nextBox.rescanAttempts === 0) {
          nextBox.status = 'RESCANNING';
          nextBox.rescanAttempts = 1;
          nextBox.conveyorProgress = 0.36;
          nextBox.position.x = conveyorProgressToX(0.36);
        } else {
          nextBox.status = 'SCANNED';
          nextBox.destinationZone = COLOR_TO_ZONE[scan.detectedColor];
          totalSortedDelta += 1;
          this.emit({
            eventType: 'BOX_SCANNED',
            source: scanner.id,
            timestamp: Date.now(),
            payload: {
              boxId: nextBox.id,
              detectedColor: scan.detectedColor,
              confidence: scan.confidence,
              rgb: scan.rgb,
            },
          });
        }
      }

      if (
        nextProgress >= 0.99 &&
        (nextBox.status === 'SCANNED' || nextBox.status === 'ON_CONVEYOR') &&
        loader.status === 'RUNNING'
      ) {
        nextBox.status = 'WAITING_FOR_TRUCK';
        loader.armExtension = 1.0;
        boxesProcessedDelta += 1;
        totalLoadedDelta += 1;
      }

      return nextBox;
    });

    conv.boxesProcessed += boxesProcessedDelta;
    loader.totalLoaded += totalLoadedDelta;

    const truckResult = stepTruckController({
      truck: this.state.truck,
      boxes: conveyorBoxes,
      zones: this.state.zones,
      chargingStation: this.state.chargingStation,
      obstacles: this.state.obstacles,
      simTimeSec: nextSimTime,
      dtSec: dt,
    });

    loader.stagingCount = truckResult.boxes.filter((b) => b.status === 'WAITING_FOR_TRUCK').length;

    const updatedDeliveryHistory =
      truckResult.newDeliveries.length > 0
        ? [...truckResult.newDeliveries, ...this.state.deliveryHistory].slice(0, 100)
        : this.state.deliveryHistory;

    for (const del of truckResult.newDeliveries) {
      this.emit({
        eventType: 'BOX_DELIVERED',
        source: truckResult.truck.id,
        timestamp: Date.now(),
        payload: { ...del },
      });
    }

    let updatedAlerts = this.state.alerts;
    if (truckResult.alertsToRaise.length > 0) {
      const raised = truckResult.alertsToRaise.map((a) =>
        this.createAlert(a.source, a.severity, a.message)
      );
      updatedAlerts = [...raised, ...this.state.alerts].slice(0, 50);
      for (const a of truckResult.alertsToRaise) {
        if (a.severity !== 'INFO') {
          this.emit({
            eventType: 'FAULT_RAISED',
            source: a.source,
            timestamp: Date.now(),
            payload: { severity: a.severity, message: a.message },
          });
        }
      }
    }

    const totalSorted = this.state.metrics.totalSorted + totalSortedDelta;
    const totalDelivered = this.state.metrics.totalDelivered + truckResult.newDeliveries.length;
    const totalRejected = this.state.metrics.totalRejected + totalRejectedDelta;
    const totalInspected = totalSorted + totalRejected;
    const sortingAccuracyPct =
      totalInspected > 0 ? Math.round((totalSorted / totalInspected) * 1000) / 10 : 100;

    const avgDeliveryTimeSec =
      updatedDeliveryHistory.length > 0
        ? Number(
            (
              updatedDeliveryHistory.reduce((acc, r) => acc + r.deliveryTimeSec, 0) /
              updatedDeliveryHistory.length
            ).toFixed(1)
          )
        : this.state.metrics.averageDeliveryTimeSec;

    const isTruckBusy =
      truckResult.truck.status === 'MOVING_TO_ZONE' ||
      truckResult.truck.status === 'LOADING' ||
      truckResult.truck.status === 'UNLOADING' ||
      truckResult.truck.status === 'RETURNING';
    this.truckActiveTimeSec += isTruckBusy ? dt : 0;
    const truckUtilizationPct =
      nextSimTime > 0
        ? Math.min(100, Math.round((this.truckActiveTimeSec / nextSimTime) * 1000) / 10)
        : 0;

    let nextTelemetryHistory = this.state.telemetryHistory;
    if (nextSimTime - this.lastSampleSimSec >= 1.0) {
      this.lastSampleSimSec = nextSimTime;
      const sample: TelemetrySample = {
        simTimeSec: Number(nextSimTime.toFixed(1)),
        generated: this.state.metrics.totalGenerated,
        sorted: totalSorted,
        delivered: totalDelivered,
        rejected: totalRejected,
        batteryPct: Number(truckResult.truck.batteryPct.toFixed(1)),
        conveyorTempC: conv.motorTempC,
        accuracyPct: sortingAccuracyPct,
      };
      nextTelemetryHistory = [...this.state.telemetryHistory, sample].slice(-90);
    }

    this.state = {
      ...this.state,
      simTimeSec: nextSimTime,
      conveyor: conv,
      scanner,
      loader,
      truck: truckResult.truck,
      zones: truckResult.zones,
      chargingStation: truckResult.chargingStation,
      boxes: truckResult.boxes,
      deliveryHistory: updatedDeliveryHistory,
      telemetryHistory: nextTelemetryHistory,
      alerts: updatedAlerts,
      metrics: {
        ...this.state.metrics,
        totalSorted,
        totalDelivered,
        totalRejected,
        inTransitCount: truckResult.boxes.filter(
          (b) =>
            b.status === 'ON_CONVEYOR' ||
            b.status === 'IN_TRANSIT' ||
            b.status === 'LOADED' ||
            b.status === 'RESCANNING'
        ).length,
        sortingAccuracyPct,
        averageDeliveryTimeSec: avgDeliveryTimeSec,
        energyConsumedKwh: Number(
          (this.state.metrics.energyConsumedKwh + truckResult.energyDeltaKwh).toFixed(3)
        ),
        truckUtilizationPct,
      },
    };

    if (shouldSpawn) {
      this.generateBox();
    }
  }

  applyCommand(cmd: SimulationCommand): void {
    const s = this.state;
    switch (cmd.type) {
      case 'SIM_START':
        this.state = { ...s, runState: 'RUNNING' };
        if (s.boxes.length === 0) this.generateBox();
        break;
      case 'SIM_PAUSE':
        this.state = { ...s, runState: 'PAUSED' };
        break;
      case 'SIM_RESUME':
        this.state = { ...s, runState: 'RUNNING' };
        break;
      case 'SIM_RESET':
        this.rng = new SeededRng(DEFAULT_SEED);
        this.boxCounter = 0;
        this.spawnAccumulatorSec = 0;
        this.lastSampleSimSec = -1;
        this.truckActiveTimeSec = 0;
        this.state = this.buildInitialSnapshot();
        break;
      case 'SIM_SET_SPEED':
        this.state = {
          ...s,
          speedMultiplier: Math.max(0.25, Math.min(4, cmd.speedMultiplier)),
        };
        break;
      case 'SIM_TOGGLE_AUTO_SPAWN':
        this.state = { ...s, autoSpawnEnabled: !s.autoSpawnEnabled };
        break;
      case 'SIM_SET_SPAWN_INTERVAL':
        this.state = { ...s, spawnIntervalSec: Math.max(1, Math.min(12, cmd.seconds)) };
        break;
      case 'SIM_SET_COLOR_DIST':
        this.state = { ...s, colorDistribution: { ...cmd.distribution } };
        break;
      case 'SIM_SET_SEED': {
        const cleanSeed = Number.isFinite(cmd.seed) && cmd.seed > 0 ? Math.floor(cmd.seed) : DEFAULT_SEED;
        this.rng = new SeededRng(cleanSeed);
        this.state = { ...s, seed: cleanSeed };
        break;
      }
      case 'BOX_GENERATE':
        this.generateBox(cmd.color);
        break;
      case 'CONVEYOR_TOGGLE':
        this.state = {
          ...s,
          conveyor: {
            ...s.conveyor,
            status: s.conveyor.status === 'RUNNING' ? 'STOPPED' : 'RUNNING',
          },
        };
        break;
      case 'CONVEYOR_SET_SPEED':
        this.state = {
          ...s,
          conveyor: {
            ...s.conveyor,
            speedMetersPerSec: Math.max(0.5, Math.min(5, cmd.speed)),
          },
        };
        break;
      case 'SCANNER_TOGGLE':
        this.state = {
          ...s,
          scanner: {
            ...s.scanner,
            status: s.scanner.status === 'RUNNING' ? 'STOPPED' : 'RUNNING',
          },
        };
        break;
      case 'LOADER_TOGGLE':
        this.state = {
          ...s,
          loader: {
            ...s.loader,
            status: s.loader.status === 'RUNNING' ? 'STOPPED' : 'RUNNING',
          },
        };
        break;
      case 'TRUCK_SET_MODE':
        this.state = {
          ...s,
          truck: {
            ...s.truck,
            mode: cmd.mode,
            status: s.truck.status === 'FAULT' ? 'IDLE' : s.truck.status,
          },
        };
        break;
      case 'TRUCK_TOGGLE_HEADLIGHTS':
        this.state = {
          ...s,
          truck: { ...s.truck, headlightsOn: !s.truck.headlightsOn },
        };
        break;
      case 'TRUCK_SET_CAPACITY':
        this.state = {
          ...s,
          truck: { ...s.truck, loadCapacity: Math.max(1, Math.min(6, cmd.capacity)) },
        };
        break;
      case 'TRUCK_SET_CHARGING_THRESHOLD':
        this.state = {
          ...s,
          truck: {
            ...s.truck,
            chargingThresholdPct: Math.max(10, Math.min(60, cmd.thresholdPct)),
          },
        };
        break;
      case 'TRUCK_SET_BATTERY': {
        const clamped = Math.max(0, Math.min(100, cmd.batteryPct));
        this.state = {
          ...s,
          truck: {
            ...s.truck,
            batteryPct: clamped,
            status:
              clamped > 5 && s.truck.status === 'LOW_BATTERY_STOP' ? 'IDLE' : s.truck.status,
          },
        };
        break;
      }
      case 'TRUCK_DISPATCH': {
        const dest = getTruckDestinationCoords(cmd.target);
        const result = calculateAStarPath(s.truck.position, dest, s.obstacles);
        if (!result.reachable) {
          this.state = {
            ...s,
            truck: { ...s.truck, speed: 0, activeRoute: [], status: 'FAULT' },
            alerts: [
              this.createAlert('PATHFINDING', 'CRITICAL', `Blocked path: cannot route to ${cmd.target}.`),
              ...s.alerts,
            ].slice(0, 50),
          };
        } else {
          this.state = {
            ...s,
            truck: {
              ...s.truck,
              currentDestination: cmd.target,
              activeRoute: result.path,
              status: cmd.target === 'LOADING_DOCK' ? 'RETURNING' : 'MOVING_TO_ZONE',
            },
          };
        }
        break;
      }
      case 'TRUCK_MANUAL_LOAD': {
        const dockCoords = getTruckDestinationCoords('LOADING_DOCK');
        if (Math.hypot(s.truck.position.x - dockCoords.x, s.truck.position.z - dockCoords.z) > 2.0) {
          this.state = {
            ...s,
            alerts: [
              this.createAlert('TRUCK_MANUAL', 'WARNING', 'Move truck to Loading Dock before loading boxes.'),
              ...s.alerts,
            ].slice(0, 50),
          };
          break;
        }
        const loadedIds = [...s.truck.carriedBoxIds];
        const nextBoxes = s.boxes.map((box) => {
          if (
            loadedIds.length < s.truck.loadCapacity &&
            box.status === 'WAITING_FOR_TRUCK' &&
            box.destinationZone &&
            box.destinationZone !== 'REJECTION_AREA'
          ) {
            const slotIdx = loadedIds.length;
            loadedIds.push(box.id);
            return {
              ...box,
              status: 'IN_TRANSIT' as const,
              position: computeTruckCargoWorldPos(s.truck.position, s.truck.rotationY, slotIdx),
            };
          }
          return box;
        });
        this.state = {
          ...s,
          boxes: nextBoxes,
          truck: { ...s.truck, carriedBoxIds: loadedIds },
          loader: {
            ...s.loader,
            stagingCount: nextBoxes.filter((b) => b.status === 'WAITING_FOR_TRUCK').length,
          },
        };
        break;
      }
      case 'TRUCK_MANUAL_UNLOAD': {
        const dest = s.truck.currentDestination;
        if (!dest || dest === 'LOADING_DOCK' || dest === 'CHARGING_STATION') break;
        const zones = {
          RED_ZONE: { ...s.zones.RED_ZONE, deliveredBoxIds: [...s.zones.RED_ZONE.deliveredBoxIds] },
          BLUE_ZONE: { ...s.zones.BLUE_ZONE, deliveredBoxIds: [...s.zones.BLUE_ZONE.deliveredBoxIds] },
          GREEN_ZONE: { ...s.zones.GREEN_ZONE, deliveredBoxIds: [...s.zones.GREEN_ZONE.deliveredBoxIds] },
          YELLOW_ZONE: { ...s.zones.YELLOW_ZONE, deliveredBoxIds: [...s.zones.YELLOW_ZONE.deliveredBoxIds] },
        };
        const remaining: string[] = [];
        const newRecords: DeliveryRecord[] = [];
        const nextBoxes = s.boxes.map((b) => ({ ...b }));
        for (const id of s.truck.carriedBoxIds) {
          const idx = nextBoxes.findIndex((b) => b.id === id);
          if (idx === -1) continue;
          const box = nextBoxes[idx];
          if (box.destinationZone === dest && hasZoneCapacity(zones[dest])) {
            const slotIdx = zones[dest].boxCount;
            zones[dest].boxCount += 1;
            zones[dest].deliveredBoxIds.push(box.id);
            nextBoxes[idx] = {
              ...box,
              status: 'DELIVERED',
              deliveredSimSec: s.simTimeSec,
              position: computeZoneBoxWorldPos(dest, slotIdx),
            };
            newRecords.push({
              boxId: box.id,
              color: zones[dest].color,
              zoneId: dest,
              deliveredAtSimSec: s.simTimeSec,
              deliveryTimeSec: Math.max(0.1, Number((s.simTimeSec - box.createdSimSec).toFixed(2))),
              weightKg: box.weightKg,
            });
          } else {
            remaining.push(id);
          }
        }
        this.state = {
          ...s,
          boxes: nextBoxes,
          zones,
          truck: { ...s.truck, carriedBoxIds: remaining },
          deliveryHistory: [...newRecords, ...s.deliveryHistory].slice(0, 100),
          metrics: {
            ...s.metrics,
            totalDelivered: s.metrics.totalDelivered + newRecords.length,
          },
        };
        break;
      }
      case 'TRUCK_STOP':
        this.state = {
          ...s,
          truck: { ...s.truck, speed: 0, activeRoute: [], status: 'PAUSED' },
        };
        break;
      case 'TRUCK_RESUME':
        this.state = {
          ...s,
          truck: {
            ...s.truck,
            status: s.truck.batteryPct <= 5 ? 'LOW_BATTERY_STOP' : 'IDLE',
          },
        };
        break;
      case 'OBSTACLE_TOGGLE': {
        const nextObstacles = s.obstacles.map((obs) =>
          obs.id === cmd.id ? { ...obs, active: !obs.active } : obs
        );
        const toggled = nextObstacles.find((o) => o.id === cmd.id);
        this.state = {
          ...s,
          obstacles: nextObstacles,
          alerts: [
            this.createAlert(
              'AISLE_SENSOR',
              'WARNING',
              toggled?.active ? `Obstacle placed: ${toggled.label}.` : `Obstacle cleared: ${toggled?.label ?? cmd.id}.`
            ),
            ...s.alerts,
          ].slice(0, 50),
        };
        break;
      }
      case 'FAULT_INJECT': {
        if (cmd.fault === 'CONVEYOR_JAM') {
          this.state = {
            ...s,
            conveyor: { ...s.conveyor, status: 'FAULT', motorTempC: 78.4 },
            alerts: [this.createAlert('conveyor-main', 'CRITICAL', 'FAULT: Conveyor belt mechanical jam detected.'), ...s.alerts].slice(0, 50),
          };
        } else if (cmd.fault === 'SCANNER_FAILURE') {
          this.state = {
            ...s,
            scanner: { ...s.scanner, status: 'FAULT' },
            alerts: [this.createAlert('scanner-rgb-01', 'CRITICAL', 'FAULT: Optical RGB scanner offline.'), ...s.alerts].slice(0, 50),
          };
        } else if (cmd.fault === 'TRUCK_FAILURE') {
          this.state = {
            ...s,
            truck: { ...s.truck, status: 'FAULT', speed: 0, activeRoute: [] },
            alerts: [this.createAlert('agv-truck-01', 'CRITICAL', 'FAULT: AGV traction drive error — halted.'), ...s.alerts].slice(0, 50),
          };
        } else if (cmd.fault === 'LOW_BATTERY') {
          this.state = {
            ...s,
            truck: { ...s.truck, batteryPct: 16 },
            alerts: [this.createAlert('agv-truck-01', 'WARNING', 'Low battery simulated (16%).'), ...s.alerts].slice(0, 50),
          };
        } else if (cmd.fault === 'BLOCKED_PATH') {
          this.state = {
            ...s,
            obstacles: s.obstacles.map((o) => ({ ...o, active: true })),
            alerts: [this.createAlert('AISLE_SENSOR', 'WARNING', 'Simulated aisle obstructions activated.'), ...s.alerts].slice(0, 50),
          };
        }
        break;
      }
      case 'FAULT_CLEAR_ALL':
        this.state = {
          ...s,
          conveyor: { ...s.conveyor, status: s.conveyor.status === 'FAULT' ? 'RUNNING' : s.conveyor.status },
          scanner: { ...s.scanner, status: s.scanner.status === 'FAULT' ? 'RUNNING' : s.scanner.status },
          loader: { ...s.loader, status: s.loader.status === 'FAULT' ? 'RUNNING' : s.loader.status },
          truck: {
            ...s.truck,
            status: s.truck.status === 'FAULT' || s.truck.status === 'LOW_BATTERY_STOP' ? 'IDLE' : s.truck.status,
            batteryPct: s.truck.batteryPct <= 5 ? 40 : s.truck.batteryPct,
          },
          obstacles: s.obstacles.map((o) => ({ ...o, active: false })),
          alerts: [
            this.createAlert('MAINTENANCE', 'INFO', 'All simulated faults cleared and equipment restored.'),
            ...s.alerts.map((a) => (a.severity === 'CRITICAL' ? { ...a, resolved: true } : a)),
          ].slice(0, 50),
        };
        break;
      case 'ALERT_RESOLVE':
        this.state = {
          ...s,
          alerts: s.alerts.map((a) => (a.id === cmd.id ? { ...a, resolved: true } : a)),
        };
        break;
    }

    this.emit({
      eventType: 'SHADOW_SYNC',
      source: 'ENGINE',
      timestamp: Date.now(),
      payload: { command: cmd.type },
    });
  }
}
