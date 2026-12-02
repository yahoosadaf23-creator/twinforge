import { create } from 'zustand';
import type {
  BoxColor,
  BoxEntity,
  CameraPreset,
  ChargingStationState,
  ColorDistribution,
  ControlStationState,
  ConveyorState,
  DataSourceMode,
  DeliveryRecord,
  DeviceShadowDocument,
  FactoryAlert,
  FactoryMetrics,
  FaultType,
  LoaderState,
  MqttMessageLog,
  ObstacleEntity,
  ScannerState,
  SelectableEntity,
  SimulationRunState,
  StorageZoneState,
  TelemetrySample,
  TruckOperatingMode,
  TruckState,
  UserSession,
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
} from './factoryLayout';
import { SeededRng, pickWeightedColor, simulateRgbScan } from '../services/seededRng';
import { localFactoryAdapter, remoteSimulatorClient } from '../services/factoryAdapter';
import { calculateAStarPath } from '../engine/pathfinding/astar';
import { stepTruckController } from '../engine/devices/truckController';
import { hasZoneCapacity } from '../engine/devices/storageManager';

const DEFAULT_SEED = 202604;

const DEFAULT_COLOR_DIST: ColorDistribution = {
  RED: 25,
  BLUE: 25,
  GREEN: 25,
  YELLOW: 25,
};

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

export interface FactoryStoreState {
  runState: SimulationRunState;
  speedMultiplier: number;
  dataSourceMode: DataSourceMode;
  simTimeSec: number;
  seed: number;
  boxCounter: number;
  autoSpawnEnabled: boolean;
  spawnIntervalSec: number;
  spawnAccumulatorSec: number;
  colorDistribution: ColorDistribution;

  conveyor: ConveyorState;
  scanner: ScannerState;
  loader: LoaderState;
  truck: TruckState;
  zones: Record<ZoneId, StorageZoneState>;
  chargingStation: ChargingStationState;
  controlStation: ControlStationState;

  boxes: BoxEntity[];
  obstacles: ObstacleEntity[];
  deliveryHistory: DeliveryRecord[];
  telemetryHistory: TelemetrySample[];
  lastSampleSimSec: number;
  truckActiveTimeSec: number;
  alerts: FactoryAlert[];
  metrics: FactoryMetrics;

  cameraPreset: CameraPreset;
  selectedEntity: SelectableEntity | null;
  userSession: UserSession;

  backendStatus: 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'ERROR';
  backendError: string | null;
  mqttMode: string | null;
  shadows: Record<string, DeviceShadowDocument>;
  mqttLogs: MqttMessageLog[];

  // Actions
  connectBackendSimulator: () => void;
  disconnectBackendSimulator: () => void;
  startSimulation: () => void;
  pauseSimulation: () => void;
  resumeSimulation: () => void;
  resetSimulation: () => void;
  setSpeedMultiplier: (speed: number) => void;
  toggleAutoSpawn: () => void;
  setSpawnIntervalSec: (seconds: number) => void;
  setColorDistribution: (dist: ColorDistribution) => void;

  generateBox: (forcedColor?: BoxColor) => void;
  stepSimulation: (dtSec: number) => void;

  toggleConveyor: () => void;
  setConveyorSpeed: (speed: number) => void;
  toggleScanner: () => void;
  toggleLoader: () => void;

  setTruckMode: (mode: TruckOperatingMode) => void;
  toggleTruckHeadlights: () => void;
  setTruckCapacity: (capacity: number) => void;
  setChargingThreshold: (thresholdPct: number) => void;
  setTruckBatteryLevel: (batteryPct: number) => void;
  dispatchTruckPreview: (target: ZoneId | 'LOADING_DOCK' | 'CHARGING_STATION') => void;
  manualLoadTruck: () => void;
  manualUnloadTruck: () => void;
  stopTruck: () => void;
  resumeTruck: () => void;

  toggleObstacle: (id: string) => void;
  injectFault: (fault: FaultType) => void;
  clearAllFaults: () => void;
  setSeed: (seed: number) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  selectEntity: (entity: SelectableEntity | null) => void;
  setUserRole: (role: UserSession['role']) => void;
  loginUser: (username: string, role: UserSession['role']) => void;
  logoutUser: () => void;
  resolveAlert: (id: string) => void;
}

let rng = new SeededRng(DEFAULT_SEED);
let alertSeq = 1;

function nextAlert(
  source: string,
  severity: FactoryAlert['severity'],
  message: string
): FactoryAlert {
  return {
    id: `alert-${alertSeq++}`,
    timestamp: Date.now(),
    source,
    severity,
    message,
    resolved: false,
  };
}

export const useFactoryStore = create<FactoryStoreState>((set, get) => ({
  runState: 'IDLE',
  speedMultiplier: 1,
  dataSourceMode: 'LOCAL_MOCK',
  simTimeSec: 0,
  seed: DEFAULT_SEED,
  boxCounter: 0,
  autoSpawnEnabled: true,
  spawnIntervalSec: 3.5,
  spawnAccumulatorSec: 0,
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
  lastSampleSimSec: -1,
  truckActiveTimeSec: 0,
  alerts: [
    {
      id: 'alert-boot-01',
      timestamp: Date.now(),
      source: 'SYSTEM',
      severity: 'INFO',
      message: 'TwinForge Phase 2 autonomous sorting & A* navigation ready (Local Mock Mode).',
      resolved: false,
    },
  ],
  metrics: createInitialMetrics(),

  cameraPreset: 'isometric',
  selectedEntity: null,
  userSession: {
    username: 'admin.demo',
    role: 'ADMIN',
    authProvider: 'LOCAL_MOCK',
    authenticated: true,
  },

  backendStatus: 'DISCONNECTED',
  backendError: null,
  mqttMode: null,
  shadows: {},
  mqttLogs: [],

  connectBackendSimulator: () => {
    set({
      dataSourceMode: 'SIMULATOR_BACKEND',
      backendStatus: 'CONNECTING',
      backendError: null,
    });
    remoteSimulatorClient.connect(
      (msg) => {
        const snap = msg.snapshot;
        set({
          runState: snap.runState,
          speedMultiplier: snap.speedMultiplier,
          simTimeSec: snap.simTimeSec,
          seed: snap.seed,
          autoSpawnEnabled: snap.autoSpawnEnabled,
          spawnIntervalSec: snap.spawnIntervalSec,
          colorDistribution: snap.colorDistribution,
          conveyor: snap.conveyor,
          scanner: snap.scanner,
          loader: snap.loader,
          truck: snap.truck,
          zones: snap.zones,
          chargingStation: snap.chargingStation,
          controlStation: snap.controlStation,
          boxes: snap.boxes,
          obstacles: snap.obstacles,
          deliveryHistory: snap.deliveryHistory,
          telemetryHistory: snap.telemetryHistory,
          alerts: snap.alerts,
          metrics: snap.metrics,
          shadows: msg.shadows,
          mqttMode: msg.mqttMode,
          mqttLogs: msg.mqttLogs,
        });
      },
      (status, message) => {
        set({
          backendStatus: status,
          backendError: message ?? null,
        });
      }
    );
  },

  disconnectBackendSimulator: () => {
    remoteSimulatorClient.disconnect();
    set({
      dataSourceMode: 'LOCAL_MOCK',
      backendStatus: 'DISCONNECTED',
      backendError: null,
      mqttMode: null,
      shadows: {},
      mqttLogs: [],
    });
  },

  startSimulation: () => {
    const state = get();
    if (state.dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'SIM_START' });
      return;
    }
    set({ runState: 'RUNNING' });
    if (state.boxes.length === 0) {
      get().generateBox();
    }
    localFactoryAdapter.publishEvent({
      timestamp: Date.now(),
      source: 'SIM_ENGINE',
      eventType: 'SIMULATION_STARTED',
      payload: { speedMultiplier: state.speedMultiplier },
    });
  },

  pauseSimulation: () => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'SIM_PAUSE' });
      return;
    }
    set({ runState: 'PAUSED' });
    localFactoryAdapter.publishEvent({
      timestamp: Date.now(),
      source: 'SIM_ENGINE',
      eventType: 'SIMULATION_PAUSED',
      payload: { simTimeSec: get().simTimeSec },
    });
  },

  resumeSimulation: () => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'SIM_RESUME' });
      return;
    }
    set({ runState: 'RUNNING' });
    localFactoryAdapter.publishEvent({
      timestamp: Date.now(),
      source: 'SIM_ENGINE',
      eventType: 'SIMULATION_RESUMED',
      payload: { simTimeSec: get().simTimeSec },
    });
  },

  resetSimulation: () => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'SIM_RESET' });
      return;
    }
    rng = new SeededRng(DEFAULT_SEED);
    set({
      runState: 'IDLE',
      speedMultiplier: 1,
      simTimeSec: 0,
      boxCounter: 0,
      autoSpawnEnabled: true,
      spawnIntervalSec: 3.5,
      spawnAccumulatorSec: 0,
      colorDistribution: { ...DEFAULT_COLOR_DIST },
      conveyor: createInitialConveyor(),
      scanner: createInitialScanner(),
      loader: createInitialLoader(),
      truck: createInitialTruck(),
      zones: createInitialZones(),
      boxes: [],
      obstacles: INITIAL_OBSTACLES.map((o) => ({ ...o, position: { ...o.position } })),
      deliveryHistory: [],
      telemetryHistory: [],
      lastSampleSimSec: -1,
      truckActiveTimeSec: 0,
      metrics: createInitialMetrics(),
      selectedEntity: null,
      alerts: [
        nextAlert('SIM_ENGINE', 'INFO', 'Simulation state reset to deterministic baseline.'),
      ],
    });
  },

  setSpeedMultiplier: (speed) => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'SIM_SET_SPEED', speedMultiplier: speed });
      return;
    }
    set({ speedMultiplier: Math.max(0.25, Math.min(4, speed)) });
  },

  toggleAutoSpawn: () => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'SIM_TOGGLE_AUTO_SPAWN' });
      return;
    }
    set((s) => ({ autoSpawnEnabled: !s.autoSpawnEnabled }));
  },

  setSpawnIntervalSec: (seconds) => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'SIM_SET_SPAWN_INTERVAL', seconds });
      return;
    }
    set({ spawnIntervalSec: Math.max(1.0, Math.min(12, seconds)) });
  },

  setColorDistribution: (dist) => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'SIM_SET_COLOR_DIST', distribution: dist });
      return;
    }
    set({ colorDistribution: { ...dist } });
  },

  generateBox: (forcedColor) => {
    const state = get();
    if (state.dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'BOX_GENERATE', color: forcedColor });
      return;
    }
    const intakeBlocked = state.boxes.some(
      (b) => (b.status === 'ON_CONVEYOR' || b.status === 'CREATED') && b.conveyorProgress < 0.14
    );
    if (intakeBlocked && !forcedColor) {
      return;
    }

    const nextCount = state.boxCounter + 1;
    const trueColor = forcedColor ?? pickWeightedColor(rng, state.colorDistribution);
    const weightKg = Math.round(rng.range(4.2, 18.8) * 10) / 10;
    const startX = conveyorProgressToX(0);

    const newBox: BoxEntity = {
      id: `BOX-${String(nextCount).padStart(4, '0')}`,
      trueColor,
      detectedColor: null,
      sampledRgb: null,
      confidence: null,
      weightKg,
      createdAt: Date.now(),
      createdSimSec: state.simTimeSec,
      position: { x: startX, y: CONVEYOR_GEOMETRY.beltY + 0.34, z: CONVEYOR_GEOMETRY.z },
      conveyorProgress: 0,
      status: 'ON_CONVEYOR',
      destinationZone: null,
      rescanAttempts: 0,
    };

    // Keep active + delivered boxes up to warehouse capacity, capping only old rejected excess
    const rejected = state.boxes.filter((b) => b.status === 'REJECTED');
    let baseBoxes = state.boxes;
    if (rejected.length > 12) {
      const oldestRejectedId = rejected[0].id;
      baseBoxes = state.boxes.filter((b) => b.id !== oldestRejectedId);
    }

    set({
      boxCounter: nextCount,
      boxes: [...baseBoxes, newBox],
      metrics: {
        ...state.metrics,
        totalGenerated: state.metrics.totalGenerated + 1,
      },
    });

    localFactoryAdapter.publishEvent({
      timestamp: Date.now(),
      source: 'BOX_GENERATOR',
      eventType: 'BOX_CREATED',
      payload: { id: newBox.id, color: trueColor, weightKg },
    });
  },

  stepSimulation: (rawDtSec) => {
    const state = get();
    if (state.dataSourceMode === 'SIMULATOR_BACKEND') return;
    if (state.runState !== 'RUNNING') return;

    const dt = Math.min(rawDtSec, 0.05) * state.speedMultiplier;
    const nextSimTime = state.simTimeSec + dt;

    let spawnAcc = state.spawnAccumulatorSec + dt;
    let shouldSpawn = false;
    if (
      state.autoSpawnEnabled &&
      state.conveyor.status === 'RUNNING' &&
      spawnAcc >= state.spawnIntervalSec
    ) {
      spawnAcc = 0;
      shouldSpawn = true;
    }

    // 1. Update Conveyor
    const conv = { ...state.conveyor };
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

    // 2. Update Scanner & Loader visuals
    const scanner = { ...state.scanner };
    scanner.activeScanFlash = Math.max(0, scanner.activeScanFlash - dt * 2.4);

    const loader = { ...state.loader };
    loader.armExtension = Math.max(0, loader.armExtension - dt * 2.0);

    let boxesProcessedDelta = 0;
    let totalLoadedDelta = 0;
    let totalSortedDelta = 0;
    let totalRejectedDelta = 0;
    let waitingCount = 0;
    let rejectedCount = 0;

    // 3. Advance Boxes along Conveyor & Scanner
    const conveyorBoxes = state.boxes.map((box) => {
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

      if (
        box.status !== 'ON_CONVEYOR' &&
        box.status !== 'SCANNED' &&
        box.status !== 'RESCANNING'
      ) {
        return box;
      }

      if (conv.status !== 'RUNNING') {
        return box;
      }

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
        const scan = simulateRgbScan(rng, nextBox.trueColor, nextBox.rescanAttempts);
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

    // 4. Step Autonomous / Manual Truck Controller (A* pathfinding, loading, unloading, battery)
    const truckResult = stepTruckController({
      truck: state.truck,
      boxes: conveyorBoxes,
      zones: state.zones,
      chargingStation: state.chargingStation,
      obstacles: state.obstacles,
      simTimeSec: nextSimTime,
      dtSec: dt,
    });

    loader.stagingCount = truckResult.boxes.filter((b) => b.status === 'WAITING_FOR_TRUCK').length;

    const updatedDeliveryHistory =
      truckResult.newDeliveries.length > 0
        ? [...truckResult.newDeliveries, ...state.deliveryHistory].slice(0, 100)
        : state.deliveryHistory;

    for (const del of truckResult.newDeliveries) {
      localFactoryAdapter.publishEvent({
        timestamp: Date.now(),
        source: truckResult.truck.name,
        eventType: 'BOX_DELIVERED',
        payload: { ...del },
      });
    }

    let updatedAlerts = state.alerts;
    if (truckResult.alertsToRaise.length > 0) {
      const raised = truckResult.alertsToRaise.map((a) =>
        nextAlert(a.source, a.severity, a.message)
      );
      updatedAlerts = [...raised, ...state.alerts].slice(0, 50);
    }

    const totalSorted = state.metrics.totalSorted + totalSortedDelta;
    const totalDelivered = state.metrics.totalDelivered + truckResult.newDeliveries.length;
    const totalRejected = state.metrics.totalRejected + totalRejectedDelta;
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
        : state.metrics.averageDeliveryTimeSec;

    const isTruckBusy =
      truckResult.truck.status === 'MOVING_TO_ZONE' ||
      truckResult.truck.status === 'LOADING' ||
      truckResult.truck.status === 'UNLOADING' ||
      truckResult.truck.status === 'RETURNING';
    const nextTruckActiveTime = state.truckActiveTimeSec + (isTruckBusy ? dt : 0);
    const truckUtilizationPct =
      nextSimTime > 0
        ? Math.min(100, Math.round((nextTruckActiveTime / nextSimTime) * 1000) / 10)
        : 0;

    let nextTelemetryHistory = state.telemetryHistory;
    let nextLastSampleSimSec = state.lastSampleSimSec;
    if (nextSimTime - state.lastSampleSimSec >= 1.0) {
      nextLastSampleSimSec = nextSimTime;
      const sample: TelemetrySample = {
        simTimeSec: Number(nextSimTime.toFixed(1)),
        generated: state.metrics.totalGenerated,
        sorted: totalSorted,
        delivered: totalDelivered,
        rejected: totalRejected,
        batteryPct: Number(truckResult.truck.batteryPct.toFixed(1)),
        conveyorTempC: conv.motorTempC,
        accuracyPct: sortingAccuracyPct,
      };
      nextTelemetryHistory = [...state.telemetryHistory, sample].slice(-90);
    }

    set({
      simTimeSec: nextSimTime,
      spawnAccumulatorSec: spawnAcc,
      conveyor: conv,
      scanner,
      loader,
      truck: truckResult.truck,
      zones: truckResult.zones,
      chargingStation: truckResult.chargingStation,
      boxes: truckResult.boxes,
      deliveryHistory: updatedDeliveryHistory,
      telemetryHistory: nextTelemetryHistory,
      lastSampleSimSec: nextLastSampleSimSec,
      truckActiveTimeSec: nextTruckActiveTime,
      alerts: updatedAlerts,
      metrics: {
        ...state.metrics,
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
          (state.metrics.energyConsumedKwh + truckResult.energyDeltaKwh).toFixed(3)
        ),
        truckUtilizationPct,
      },
    });

    if (shouldSpawn) {
      get().generateBox();
    }
  },

  toggleConveyor: () => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'CONVEYOR_TOGGLE' });
      return;
    }
    set((s) => ({
      conveyor: {
        ...s.conveyor,
        status: s.conveyor.status === 'RUNNING' ? 'STOPPED' : 'RUNNING',
      },
    }));
  },

  setConveyorSpeed: (speed) => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'CONVEYOR_SET_SPEED', speed });
      return;
    }
    set((s) => ({
      conveyor: {
        ...s.conveyor,
        speedMetersPerSec: Math.max(0.5, Math.min(5.0, speed)),
      },
    }));
  },

  toggleScanner: () => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'SCANNER_TOGGLE' });
      return;
    }
    set((s) => ({
      scanner: {
        ...s.scanner,
        status: s.scanner.status === 'RUNNING' ? 'STOPPED' : 'RUNNING',
      },
    }));
  },

  toggleLoader: () => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'LOADER_TOGGLE' });
      return;
    }
    set((s) => ({
      loader: {
        ...s.loader,
        status: s.loader.status === 'RUNNING' ? 'STOPPED' : 'RUNNING',
      },
    }));
  },

  setTruckMode: (mode) => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'TRUCK_SET_MODE', mode });
      return;
    }
    set((s) => ({
      truck: {
        ...s.truck,
        mode,
        status: s.truck.status === 'FAULT' ? 'IDLE' : s.truck.status,
      },
    }));
  },

  toggleTruckHeadlights: () => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'TRUCK_TOGGLE_HEADLIGHTS' });
      return;
    }
    set((s) => ({
      truck: {
        ...s.truck,
        headlightsOn: !s.truck.headlightsOn,
      },
    }));
  },

  setTruckCapacity: (capacity) => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'TRUCK_SET_CAPACITY', capacity });
      return;
    }
    set((s) => ({
      truck: {
        ...s.truck,
        loadCapacity: Math.max(1, Math.min(6, capacity)),
      },
    }));
  },

  setChargingThreshold: (thresholdPct) => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'TRUCK_SET_CHARGING_THRESHOLD', thresholdPct });
      return;
    }
    set((s) => ({
      truck: {
        ...s.truck,
        chargingThresholdPct: Math.max(10, Math.min(60, thresholdPct)),
      },
    }));
  },

  setTruckBatteryLevel: (batteryPct) => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'TRUCK_SET_BATTERY', batteryPct });
      return;
    }
    set((s) => {
      const clamped = Math.max(0, Math.min(100, batteryPct));
      return {
        truck: {
          ...s.truck,
          batteryPct: clamped,
          status:
            clamped > 5 && s.truck.status === 'LOW_BATTERY_STOP' ? 'IDLE' : s.truck.status,
        },
      };
    });
  },

  dispatchTruckPreview: (target) => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'TRUCK_DISPATCH', target });
      return;
    }
    set((s) => {
      const dest = getTruckDestinationCoords(target);
      const result = calculateAStarPath(s.truck.position, dest, s.obstacles);
      if (!result.reachable) {
        return {
          truck: {
            ...s.truck,
            speed: 0,
            activeRoute: [],
            status: 'FAULT',
          },
          alerts: [
            nextAlert('PATHFINDING', 'CRITICAL', `Blocked path: cannot route to ${target}.`),
            ...s.alerts,
          ].slice(0, 50),
        };
      }
      return {
        truck: {
          ...s.truck,
          currentDestination: target,
          activeRoute: result.path,
          status: target === 'LOADING_DOCK' ? 'RETURNING' : 'MOVING_TO_ZONE',
        },
      };
    });
  },

  manualLoadTruck: () => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'TRUCK_MANUAL_LOAD' });
      return;
    }
    set((s) => {
      const dockCoords = getTruckDestinationCoords('LOADING_DOCK');
      if (Math.hypot(s.truck.position.x - dockCoords.x, s.truck.position.z - dockCoords.z) > 2.0) {
        return {
          alerts: [
            nextAlert('TRUCK_MANUAL', 'WARNING', 'Move truck to Loading Dock before loading boxes.'),
            ...s.alerts,
          ].slice(0, 50),
        };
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
      return {
        boxes: nextBoxes,
        truck: { ...s.truck, carriedBoxIds: loadedIds },
        loader: {
          ...s.loader,
          stagingCount: nextBoxes.filter((b) => b.status === 'WAITING_FOR_TRUCK').length,
        },
      };
    });
  },

  manualUnloadTruck: () => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'TRUCK_MANUAL_UNLOAD' });
      return;
    }
    set((s) => {
      const dest = s.truck.currentDestination;
      if (!dest || dest === 'LOADING_DOCK' || dest === 'CHARGING_STATION') {
        return {};
      }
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

      return {
        boxes: nextBoxes,
        zones,
        truck: { ...s.truck, carriedBoxIds: remaining },
        deliveryHistory: [...newRecords, ...s.deliveryHistory].slice(0, 100),
        metrics: {
          ...s.metrics,
          totalDelivered: s.metrics.totalDelivered + newRecords.length,
        },
      };
    });
  },

  stopTruck: () => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'TRUCK_STOP' });
      return;
    }
    set((s) => ({
      truck: {
        ...s.truck,
        speed: 0,
        activeRoute: [],
        status: 'PAUSED',
      },
    }));
  },

  resumeTruck: () => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'TRUCK_RESUME' });
      return;
    }
    set((s) => ({
      truck: {
        ...s.truck,
        status: s.truck.batteryPct <= 5 ? 'LOW_BATTERY_STOP' : 'IDLE',
      },
    }));
  },

  toggleObstacle: (id) => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'OBSTACLE_TOGGLE', id });
      return;
    }
    set((s) => {
      const nextObstacles = s.obstacles.map((obs) =>
        obs.id === id ? { ...obs, active: !obs.active } : obs
      );
      const toggled = nextObstacles.find((o) => o.id === id);
      const alertMsg = toggled?.active
        ? `Obstacle placed: ${toggled.label}.`
        : `Obstacle cleared: ${toggled?.label ?? id}.`;
      return {
        obstacles: nextObstacles,
        alerts: [nextAlert('AISLE_SENSOR', 'WARNING', alertMsg), ...s.alerts].slice(0, 50),
      };
    });
  },

  injectFault: (fault) => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'FAULT_INJECT', fault });
      return;
    }
    set((s) => {
      switch (fault) {
        case 'CONVEYOR_JAM':
          return {
            conveyor: { ...s.conveyor, status: 'FAULT', motorTempC: 78.4 },
            alerts: [
              nextAlert('conveyor-main', 'CRITICAL', 'FAULT: Conveyor belt mechanical jam detected.'),
              ...s.alerts,
            ].slice(0, 50),
          };
        case 'SCANNER_FAILURE':
          return {
            scanner: { ...s.scanner, status: 'FAULT' },
            alerts: [
              nextAlert('scanner-rgb-01', 'CRITICAL', 'FAULT: Optical RGB scanner offline / calibration loss.'),
              ...s.alerts,
            ].slice(0, 50),
          };
        case 'TRUCK_FAILURE':
          return {
            truck: { ...s.truck, status: 'FAULT', speed: 0, activeRoute: [] },
            alerts: [
              nextAlert('agv-truck-01', 'CRITICAL', 'FAULT: AGV traction drive error — truck halted.'),
              ...s.alerts,
            ].slice(0, 50),
          };
        case 'LOW_BATTERY':
          return {
            truck: { ...s.truck, batteryPct: 16 },
            alerts: [
              nextAlert('agv-truck-01', 'WARNING', 'Low battery simulated (16%). Auto-charging triggered.'),
              ...s.alerts,
            ].slice(0, 50),
          };
        case 'BLOCKED_PATH': {
          const nextObstacles = s.obstacles.map((o) => ({ ...o, active: true }));
          return {
            obstacles: nextObstacles,
            alerts: [
              nextAlert('AISLE_SENSOR', 'WARNING', 'Simulated aisle obstructions activated on main corridors.'),
              ...s.alerts,
            ].slice(0, 50),
          };
        }
      }
    });
  },

  clearAllFaults: () => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'FAULT_CLEAR_ALL' });
      return;
    }
    set((s) => ({
      conveyor: {
        ...s.conveyor,
        status: s.conveyor.status === 'FAULT' ? 'RUNNING' : s.conveyor.status,
      },
      scanner: {
        ...s.scanner,
        status: s.scanner.status === 'FAULT' ? 'RUNNING' : s.scanner.status,
      },
      loader: {
        ...s.loader,
        status: s.loader.status === 'FAULT' ? 'RUNNING' : s.loader.status,
      },
      truck: {
        ...s.truck,
        status: s.truck.status === 'FAULT' || s.truck.status === 'LOW_BATTERY_STOP' ? 'IDLE' : s.truck.status,
        batteryPct: s.truck.batteryPct <= 5 ? 40 : s.truck.batteryPct,
      },
      obstacles: s.obstacles.map((o) => ({ ...o, active: false })),
      alerts: [
        nextAlert('MAINTENANCE', 'INFO', 'All simulated faults cleared and equipment restored.'),
        ...s.alerts.map((a) => (a.severity === 'CRITICAL' ? { ...a, resolved: true } : a)),
      ].slice(0, 50),
    }));
  },

  setSeed: (seed) => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'SIM_SET_SEED', seed });
      return;
    }
    const cleanSeed = Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : DEFAULT_SEED;
    rng = new SeededRng(cleanSeed);
    set({ seed: cleanSeed });
  },

  setCameraPreset: (preset) => set({ cameraPreset: preset }),

  selectEntity: (entity) => set({ selectedEntity: entity }),

  setUserRole: (role) =>
    set((s) => ({
      userSession: {
        ...s.userSession,
        role,
      },
    })),

  loginUser: (username, role) =>
    set({
      userSession: {
        username,
        role,
        authProvider: 'LOCAL_MOCK',
        authenticated: true,
      },
    }),

  logoutUser: () =>
    set({
      userSession: {
        username: 'guest',
        role: 'VIEWER',
        authProvider: 'LOCAL_MOCK',
        authenticated: false,
      },
    }),

  resolveAlert: (id) => {
    if (get().dataSourceMode === 'SIMULATOR_BACKEND') {
      void remoteSimulatorClient.sendCommand({ type: 'ALERT_RESOLVE', id });
      return;
    }
    set((s) => ({
      alerts: s.alerts.map((a) => (a.id === id ? { ...a, resolved: true } : a)),
    }));
  },
}));
