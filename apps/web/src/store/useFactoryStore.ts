import { create } from 'zustand';
import type {
  BatchEntity,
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
  FactorySnapshot,
  FaultType,
  LoaderState,
  MqttMessageLog,
  ObstacleEntity,
  ScannerState,
  SelectableEntity,
  SimulationCommand,
  SimulationRunState,
  StorageZoneState,
  TelemetrySample,
  TruckOperatingMode,
  TruckState,
  UserSession,
  ZoneId,
} from '@twinforge/shared-types';
import { FactorySimulationEngine } from '@twinforge/sim-engine';
import {
  CHARGING_STATION_POS,
  CONTROL_STATION_POS,
  INITIAL_OBSTACLES,
  STORAGE_ZONE_CONFIG,
  TRUCK_DOCK_POS,
} from './factoryLayout';
import {
  awsFactoryAdapter,
  getAwsConfigError,
  type AwsSocketStatus,
  type AwsStateMessage,
} from '../services/factoryAdapter';
import {
  clearPersistedCognitoSession,
  loadPersistedCognitoSession,
  sessionFromCognitoTokens,
  signInWithCognito,
} from '../services/cognitoAuth';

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
    batteryPct: 100,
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
    status: 'STOPPED',
    speedMetersPerSec: 2.2,
    motorTempC: 26.0,
    boxesProcessed: 0,
    beltOffset: 0,
  };
}

function createInitialScanner(): ScannerState {
  return {
    id: 'scanner-rgb-01',
    name: 'Optical RGB Scanner Gantry',
    status: 'STOPPED',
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
    status: 'STOPPED',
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

function createUnauthenticatedSession(): UserSession {
  return {
    username: 'guest',
    role: 'VIEWER',
    authProvider: 'COGNITO',
    authenticated: false,
  };
}

function createBootAlerts(): FactoryAlert[] {
  const configError = getAwsConfigError();
  return [
    {
      id: 'alert-aws-boot',
      timestamp: Date.now(),
      source: 'AWS_CLOUD',
      severity: configError ? 'WARNING' : 'INFO',
      message:
        configError ??
        'AWS Cloud mode enabled. Sign in via Amazon Cognito and connect to AWS API Gateway to stream live factory state.',
      resolved: false,
    },
  ];
}

export interface FactoryStoreState {
  runState: SimulationRunState;
  speedMultiplier: number;
  dataSourceMode: DataSourceMode;
  simTimeSec: number;
  seed: number;
  autoSpawnEnabled: boolean;
  spawnIntervalSec: number;
  colorDistribution: ColorDistribution;

  conveyor: ConveyorState;
  scanner: ScannerState;
  loader: LoaderState;
  truck: TruckState;
  zones: Record<ZoneId, StorageZoneState>;
  chargingStation: ChargingStationState;
  controlStation: ControlStationState;

  boxes: BoxEntity[];
  batches: BatchEntity[];
  obstacles: ObstacleEntity[];
  deliveryHistory: DeliveryRecord[];
  telemetryHistory: TelemetrySample[];
  alerts: FactoryAlert[];
  metrics: FactoryMetrics;

  cameraPreset: CameraPreset;
  selectedEntity: SelectableEntity | null;
  userSession: UserSession;

  awsStatus: AwsSocketStatus;
  awsError: string | null;
  mqttMode: string | null;
  shadows: Record<string, DeviceShadowDocument>;
  mqttLogs: MqttMessageLog[];

  // Connection, Auth & Dual-Mode Actions
  connectAwsCloud: () => void;
  disconnectAwsCloud: () => void;
  enterLocalDemo: (role: UserSession['role'], username?: string) => void;
  switchToLocalSimulation: () => void;
  stepSimulation: (deltaSec: number) => void;
  applyAwsStateUpdate: (msg: AwsStateMessage) => void;
  dispatchAwsCommand: (cmd: SimulationCommand) => Promise<void>;
  signInCognito: (username: string, password: string) => Promise<UserSession>;
  completeCognitoHostedLogin: (idToken: string, accessToken?: string) => UserSession;
  logoutUser: () => void;

  // Factory Commands (strictly forwarded to AWS Cloud)
  startSimulation: () => void;
  pauseSimulation: () => void;
  resumeSimulation: () => void;
  resetSimulation: () => void;
  setSpeedMultiplier: (speed: number) => void;
  toggleAutoSpawn: () => void;
  setSpawnIntervalSec: (seconds: number) => void;
  setColorDistribution: (dist: ColorDistribution) => void;
  generateBox: (forcedColor?: BoxColor) => void;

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
  resolveAlert: (id: string) => void;
}

const initialSession =
  typeof window !== 'undefined'
    ? loadPersistedCognitoSession() ?? createUnauthenticatedSession()
    : createUnauthenticatedSession();

const SLIDER_COMMAND_TYPES = new Set<SimulationCommand['type']>([
  'CONVEYOR_SET_SPEED',
  'SIM_SET_SPAWN_INTERVAL',
  'SIM_SET_COLOR_DIST',
  'TRUCK_SET_CAPACITY',
  'TRUCK_SET_CHARGING_THRESHOLD',
  'TRUCK_SET_BATTERY',
]);

let localEngine: FactorySimulationEngine | null = null;

function getLocalEngine(): FactorySimulationEngine {
  if (!localEngine) {
    localEngine = new FactorySimulationEngine();
  }
  return localEngine;
}

function extractSnapshotPatch(snap: FactorySnapshot) {
  return {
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
    batches: snap.batches ?? [],
    obstacles: snap.obstacles,
    deliveryHistory: snap.deliveryHistory,
    telemetryHistory: snap.telemetryHistory,
    alerts: snap.alerts,
    metrics: snap.metrics,
  };
}

export const useFactoryStore = create<FactoryStoreState>((set, get) => {
  awsFactoryAdapter.setTokenProvider(() => get().userSession.idToken);
  const sliderTimers = new Map<string, ReturnType<typeof setTimeout>>();

  const dispatchCommandNow = async (cmd: SimulationCommand): Promise<void> => {
    const state = get();
    if (!state.userSession.authenticated) {
      set({
        awsError:
          'Sign in via Amazon Cognito or launch Offline Local Demo before issuing factory commands.',
      });
      return;
    }

    if (state.dataSourceMode === 'LOCAL_MOCK') {
      const engine = getLocalEngine();
      engine.applyCommand(cmd);
      set(extractSnapshotPatch(engine.getSnapshot()));
      return;
    }

    const configError = getAwsConfigError();
    if (configError || state.dataSourceMode !== 'AWS_CONNECTED') {
      const reason =
        configError ??
        'AWS Cloud is disconnected. Connect to AWS API Gateway before sending commands (local mock simulation is disabled).';
      set((s) => ({
        awsError: reason,
        alerts: [
          {
            id: `alert-cmd-blocked-${Date.now()}`,
            timestamp: Date.now(),
            source: 'AWS_CLOUD',
            severity: 'CRITICAL' as const,
            message: reason,
            resolved: false,
          },
          ...s.alerts,
        ].slice(0, 40),
      }));
      return;
    }

    try {
      await awsFactoryAdapter.sendCommand(cmd);
    } catch (err) {
      const message = (err as Error).message;
      set((s) => ({
        awsError: message,
        alerts: [
          {
            id: `alert-cmd-err-${Date.now()}`,
            timestamp: Date.now(),
            source: 'AWS_API_GATEWAY',
            severity: 'CRITICAL' as const,
            message,
            resolved: false,
          },
          ...s.alerts,
        ].slice(0, 40),
      }));
    }
  };

  const sendCommand = async (cmd: SimulationCommand): Promise<void> => {
    if (!SLIDER_COMMAND_TYPES.has(cmd.type)) {
      await dispatchCommandNow(cmd);
      return;
    }
    const existing = sliderTimers.get(cmd.type);
    if (existing) {
      clearTimeout(existing);
    }
    const timer = setTimeout(() => {
      sliderTimers.delete(cmd.type);
      void dispatchCommandNow(cmd);
    }, 180);
    sliderTimers.set(cmd.type, timer);
  };

  return {
    runState: 'IDLE',
    speedMultiplier: 1,
    dataSourceMode: 'AWS_DISCONNECTED',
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
      status: 'OFFLINE',
    },
    controlStation: {
      id: 'control-booth-01',
      name: 'Factory Control & Monitoring Booth',
      position: { ...CONTROL_STATION_POS },
      activeOperators: 0,
      telemetryRateHz: 1,
    },

    boxes: [],
    batches: [],
    obstacles: INITIAL_OBSTACLES.map((o) => ({ ...o, position: { ...o.position } })),
    deliveryHistory: [],
    telemetryHistory: [],
    alerts: createBootAlerts(),
    metrics: createInitialMetrics(),

    cameraPreset: 'isometric',
    selectedEntity: null,
    userSession: initialSession,

    awsStatus: 'DISCONNECTED',
    awsError: getAwsConfigError(),
    mqttMode: null,
    shadows: {},
    mqttLogs: [],

    connectAwsCloud: () => {
      const currentStatus = get().awsStatus;
      if (currentStatus === 'CONNECTING' || currentStatus === 'CONNECTED') {
        return;
      }

      const configError = getAwsConfigError();
      if (configError) {
        set({
          dataSourceMode: 'AWS_DISCONNECTED',
          awsStatus: 'ERROR',
          awsError: configError,
        });
        return;
      }

      set({
        awsStatus: 'CONNECTING',
        awsError: null,
      });

      awsFactoryAdapter.connect(
        (msg) => get().applyAwsStateUpdate(msg),
        (status, message) => {
          set({
            awsStatus: status,
            dataSourceMode: status === 'CONNECTED' ? 'AWS_CONNECTED' : 'AWS_DISCONNECTED',
            awsError: message ?? null,
          });
        }
      );
    },

    disconnectAwsCloud: () => {
      awsFactoryAdapter.disconnect();
      set({
        dataSourceMode: 'AWS_DISCONNECTED',
        awsStatus: 'DISCONNECTED',
        awsError: null,
        mqttMode: null,
      });
    },

    enterLocalDemo: (role, username) => {
      for (const timer of sliderTimers.values()) {
        clearTimeout(timer);
      }
      sliderTimers.clear();
      clearPersistedCognitoSession();
      awsFactoryAdapter.disconnect();
      localEngine = new FactorySimulationEngine();
      const snap = localEngine.getSnapshot();
      const defaultName =
        role === 'ADMIN'
          ? 'local.admin'
          : role === 'OPERATOR'
          ? 'local.operator'
          : 'local.viewer';
      set({
        ...extractSnapshotPatch(snap),
        dataSourceMode: 'LOCAL_MOCK',
        awsStatus: 'DISCONNECTED',
        awsError: null,
        mqttMode: null,
        shadows: {},
        mqttLogs: [],
        userSession: {
          username: username ?? defaultName,
          role,
          authProvider: 'LOCAL_DEMO',
          authenticated: true,
        },
        alerts: [
          {
            id: `alert-local-boot-${Date.now()}`,
            timestamp: Date.now(),
            source: 'LOCAL_SIMULATOR',
            severity: 'INFO' as const,
            message:
              'Offline Local Simulation mode active. Running FactorySimulationEngine in-browser (not connected to AWS Cloud).',
            resolved: false,
          },
          ...snap.alerts,
        ].slice(0, 50),
      });
    },

    switchToLocalSimulation: () => {
      awsFactoryAdapter.disconnect();
      const engine = getLocalEngine();
      set({
        ...extractSnapshotPatch(engine.getSnapshot()),
        dataSourceMode: 'LOCAL_MOCK',
        awsStatus: 'DISCONNECTED',
        awsError: null,
        mqttMode: null,
      });
    },

    stepSimulation: (deltaSec) => {
      const state = get();
      if (state.dataSourceMode !== 'LOCAL_MOCK' || state.runState !== 'RUNNING') {
        return;
      }
      const engine = getLocalEngine();
      engine.step(deltaSec);
      set(extractSnapshotPatch(engine.getSnapshot()));
    },

    applyAwsStateUpdate: (msg) => {
      const snap = msg.snapshot;
      set({
        ...extractSnapshotPatch(snap),
        dataSourceMode: 'AWS_CONNECTED',
        awsStatus: 'CONNECTED',
        awsError: null,
        batches: msg.batches ?? snap.batches ?? [],
        shadows: msg.shadows ?? {},
        mqttMode: msg.mqttMode ?? 'AWS_IOT_CORE_TLS',
        mqttLogs: msg.mqttLogs ?? [],
      });
    },

    dispatchAwsCommand: sendCommand,

    signInCognito: async (username, password) => {
      const session = await signInWithCognito(username, password);
      set({ userSession: session });
      if (!getAwsConfigError()) {
        get().connectAwsCloud();
      }
      return session;
    },

    completeCognitoHostedLogin: (idToken, accessToken) => {
      const session = sessionFromCognitoTokens(idToken, accessToken);
      set({ userSession: session });
      if (!getAwsConfigError()) {
        get().connectAwsCloud();
      }
      return session;
    },

    logoutUser: () => {
      for (const timer of sliderTimers.values()) {
        clearTimeout(timer);
      }
      sliderTimers.clear();
      localEngine = null;
      clearPersistedCognitoSession();
      awsFactoryAdapter.disconnect();
      set({
        userSession: createUnauthenticatedSession(),
        dataSourceMode: 'AWS_DISCONNECTED',
        awsStatus: 'DISCONNECTED',
        awsError: null,
        mqttMode: null,
      });
    },

    startSimulation: () => {
      void sendCommand({ type: 'SIM_START' });
    },
    pauseSimulation: () => {
      void sendCommand({ type: 'SIM_PAUSE' });
    },
    resumeSimulation: () => {
      void sendCommand({ type: 'SIM_RESUME' });
    },
    resetSimulation: () => {
      void sendCommand({ type: 'SIM_RESET' });
    },
    setSpeedMultiplier: (speedMultiplier) => {
      void sendCommand({ type: 'SIM_SET_SPEED', speedMultiplier });
    },
    toggleAutoSpawn: () => {
      void sendCommand({ type: 'SIM_TOGGLE_AUTO_SPAWN' });
    },
    setSpawnIntervalSec: (seconds) => {
      void sendCommand({ type: 'SIM_SET_SPAWN_INTERVAL', seconds });
    },
    setColorDistribution: (distribution) => {
      void sendCommand({ type: 'SIM_SET_COLOR_DIST', distribution });
    },
    generateBox: (color) => {
      void sendCommand({ type: 'BOX_GENERATE', color });
    },

    toggleConveyor: () => {
      void sendCommand({ type: 'CONVEYOR_TOGGLE' });
    },
    setConveyorSpeed: (speed) => {
      void sendCommand({ type: 'CONVEYOR_SET_SPEED', speed });
    },
    toggleScanner: () => {
      void sendCommand({ type: 'SCANNER_TOGGLE' });
    },
    toggleLoader: () => {
      void sendCommand({ type: 'LOADER_TOGGLE' });
    },

    setTruckMode: (mode) => {
      void sendCommand({ type: 'TRUCK_SET_MODE', mode });
    },
    toggleTruckHeadlights: () => {
      void sendCommand({ type: 'TRUCK_TOGGLE_HEADLIGHTS' });
    },
    setTruckCapacity: (capacity) => {
      void sendCommand({ type: 'TRUCK_SET_CAPACITY', capacity });
    },
    setChargingThreshold: (thresholdPct) => {
      void sendCommand({ type: 'TRUCK_SET_CHARGING_THRESHOLD', thresholdPct });
    },
    setTruckBatteryLevel: (batteryPct) => {
      void sendCommand({ type: 'TRUCK_SET_BATTERY', batteryPct });
    },
    dispatchTruckPreview: (target) => {
      void sendCommand({ type: 'TRUCK_DISPATCH', target });
    },
    manualLoadTruck: () => {
      void sendCommand({ type: 'TRUCK_MANUAL_LOAD' });
    },
    manualUnloadTruck: () => {
      void sendCommand({ type: 'TRUCK_MANUAL_UNLOAD' });
    },
    stopTruck: () => {
      void sendCommand({ type: 'TRUCK_STOP' });
    },
    resumeTruck: () => {
      void sendCommand({ type: 'TRUCK_RESUME' });
    },

    toggleObstacle: (id) => {
      void sendCommand({ type: 'OBSTACLE_TOGGLE', id });
    },
    injectFault: (fault) => {
      void sendCommand({ type: 'FAULT_INJECT', fault });
    },
    clearAllFaults: () => {
      void sendCommand({ type: 'FAULT_CLEAR_ALL' });
    },
    setSeed: (seed) => {
      void sendCommand({ type: 'SIM_SET_SEED', seed });
    },
    setCameraPreset: (cameraPreset) => set({ cameraPreset }),
    selectEntity: (selectedEntity) => set({ selectedEntity }),
    resolveAlert: (id) => {
      void sendCommand({ type: 'ALERT_RESOLVE', id });
    },
  };
});
