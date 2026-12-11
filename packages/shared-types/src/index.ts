export type BoxColor = 'RED' | 'BLUE' | 'GREEN' | 'YELLOW';

export type BoxStatus =
  | 'CREATED'
  | 'ON_CONVEYOR'
  | 'SCANNED'
  | 'RESCANNING'
  | 'WAITING_FOR_TRUCK'
  | 'LOADED'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'REJECTED'
  | 'ERROR';

export type ZoneId = 'RED_ZONE' | 'BLUE_ZONE' | 'GREEN_ZONE' | 'YELLOW_ZONE';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface RGBValue {
  r: number;
  g: number;
  b: number;
}

export interface BoxEntity {
  id: string;
  trueColor: BoxColor;
  detectedColor: BoxColor | 'UNKNOWN' | null;
  sampledRgb: RGBValue | null;
  confidence: number | null;
  weightKg: number;
  createdAt: number;
  createdSimSec: number;
  deliveredSimSec?: number;
  position: Vec3;
  conveyorProgress: number; // 0.0 (start) -> 1.0 (end)
  status: BoxStatus;
  destinationZone: ZoneId | 'REJECTION_AREA' | null;
  rescanAttempts: number;
}

export type MachineOperationalStatus = 'RUNNING' | 'STOPPED' | 'FAULT' | 'MAINTENANCE';

export interface ConveyorState {
  id: 'conveyor-main';
  name: string;
  status: MachineOperationalStatus;
  speedMetersPerSec: number;
  motorTempC: number;
  boxesProcessed: number;
  beltOffset: number;
}

export interface ScannerState {
  id: 'scanner-rgb-01';
  name: string;
  status: MachineOperationalStatus;
  sensorMode: 'SIMULATED_RGB' | 'COMPUTER_VISION';
  lastDetectedColor: BoxColor | 'UNKNOWN' | null;
  lastRgb: RGBValue | null;
  lastConfidence: number | null;
  totalScanned: number;
  totalRejected: number;
  activeScanFlash: number; // 0..1 visual indicator
}

export interface LoaderState {
  id: 'loader-arm-01';
  name: string;
  status: MachineOperationalStatus;
  armExtension: number; // 0..1 animation state
  stagingCount: number;
  totalLoaded: number;
}

export type TruckStatus =
  | 'IDLE'
  | 'LOADING'
  | 'MOVING_TO_ZONE'
  | 'UNLOADING'
  | 'RETURNING'
  | 'CHARGING'
  | 'LOW_BATTERY_STOP'
  | 'FAULT'
  | 'PAUSED';

export type TruckOperatingMode = 'AUTO' | 'MANUAL';

export interface TruckState {
  id: 'agv-truck-01';
  name: string;
  mode: TruckOperatingMode;
  status: TruckStatus;
  position: Vec3;
  rotationY: number;
  speed: number;
  maxSpeed: number;
  batteryPct: number;
  chargingThresholdPct: number;
  loadCapacity: number;
  carriedBoxIds: string[];
  currentDestination: ZoneId | 'LOADING_DOCK' | 'CHARGING_STATION' | null;
  activeRoute: Vec3[];
  headlightsOn: boolean;
  wheelRotation: number;
  totalDistanceMeters: number;
  stateTimerSec: number;
}

export interface StorageZoneState {
  id: ZoneId;
  name: string;
  color: BoxColor;
  position: Vec3;
  capacity: number;
  boxCount: number;
  deliveredBoxIds: string[];
}

export interface ChargingStationState {
  id: 'charger-01';
  name: string;
  position: Vec3;
  isOccupied: boolean;
  outputKw: number;
  status: 'READY' | 'CHARGING' | 'OFFLINE';
}

export interface ControlStationState {
  id: 'control-booth-01';
  name: string;
  position: Vec3;
  activeOperators: number;
  telemetryRateHz: number;
}

export type SimulationRunState = 'IDLE' | 'RUNNING' | 'PAUSED';
export type DataSourceMode = 'LOCAL_MOCK' | 'AWS_CONNECTED' | 'AWS_DISCONNECTED';
export type CameraPreset = 'orbit' | 'top' | 'isometric' | 'follow-truck';

export type SelectableEntity =
  | { kind: 'CONVEYOR'; id: string }
  | { kind: 'SCANNER'; id: string }
  | { kind: 'LOADER'; id: string }
  | { kind: 'TRUCK'; id: string }
  | { kind: 'STORAGE_ZONE'; id: ZoneId }
  | { kind: 'CHARGING_STATION'; id: string }
  | { kind: 'CONTROL_STATION'; id: string }
  | { kind: 'BOX'; id: string };

export type AlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export interface FactoryAlert {
  id: string;
  timestamp: number;
  source: string;
  severity: AlertSeverity;
  message: string;
  resolved: boolean;
}

export interface ColorDistribution {
  RED: number;
  BLUE: number;
  GREEN: number;
  YELLOW: number;
}

export interface ObstacleEntity {
  id: string;
  label: string;
  position: Vec3;
  active: boolean;
}

export interface DeliveryRecord {
  boxId: string;
  color: BoxColor;
  zoneId: ZoneId;
  deliveredAtSimSec: number;
  deliveryTimeSec: number;
  weightKg: number;
}

export interface TelemetrySample {
  simTimeSec: number;
  generated: number;
  sorted: number;
  delivered: number;
  rejected: number;
  batteryPct: number;
  conveyorTempC: number;
  accuracyPct: number;
}

export type FaultType =
  | 'CONVEYOR_JAM'
  | 'SCANNER_FAILURE'
  | 'TRUCK_FAILURE'
  | 'LOW_BATTERY'
  | 'BLOCKED_PATH';

export interface FactoryMetrics {
  totalGenerated: number;
  totalSorted: number;
  totalDelivered: number;
  totalRejected: number;
  inTransitCount: number;
  sortingAccuracyPct: number;
  averageDeliveryTimeSec: number;
  energyConsumedKwh: number;
  truckUtilizationPct: number;
}

export interface UserSession {
  username: string;
  email?: string;
  role: 'ADMIN' | 'OPERATOR' | 'VIEWER';
  authProvider: 'COGNITO' | 'LOCAL_DEMO';
  idToken?: string;
  accessToken?: string;
  authenticated: boolean;
}

export type BatchStatus = 'FORMING' | 'READY' | 'DISPATCHED' | 'IN_TRANSIT' | 'DELIVERED' | 'FAILED';

export interface BatchEntity {
  batchId: string;
  color: BoxColor;
  targetZone: ZoneId;
  boxIds: string[];
  totalWeightKg: number;
  status: BatchStatus;
  createdAt: number;
  dispatchedAt?: number;
  deliveredAt?: number;
  executionArn?: string;
}

export interface TruckMissionRecord {
  missionId: string;
  batchId: string;
  truckId: 'agv-truck-01';
  targetZone: ZoneId | 'CHARGING_STATION' | 'LOADING_DOCK';
  route: Vec3[];
  estimatedEnergyPct: number;
  status: 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'CHARGING_REQUIRED' | 'FAILED';
  createdAt: number;
}

export interface AwsFactoryEvent {
  detailType:
    | 'BoxScanned'
    | 'BoxRejected'
    | 'BatchReady'
    | 'LowBattery'
    | 'ObstacleDetected'
    | 'MachineFault';
  source: 'twinforge.iot.core' | 'twinforge.lambda' | 'twinforge.stepfunctions';
  timestamp: number;
  detail: Record<string, unknown>;
}

export interface DeviceShadowDocument {
  thingName: string;
  desired: Record<string, unknown>;
  reported: Record<string, unknown>;
  delta: Record<string, unknown>;
  version: number;
  updatedAt: number;
}

export interface MqttMessageLog {
  id: string;
  topic: string;
  payload: Record<string, unknown>;
  timestamp: number;
  direction: 'PUBLISH' | 'SUBSCRIBE';
}

export type SimulationCommand =
  | { type: 'SIM_START' }
  | { type: 'SIM_PAUSE' }
  | { type: 'SIM_RESUME' }
  | { type: 'SIM_RESET' }
  | { type: 'SIM_SET_SPEED'; speedMultiplier: number }
  | { type: 'SIM_TOGGLE_AUTO_SPAWN' }
  | { type: 'SIM_SET_SPAWN_INTERVAL'; seconds: number }
  | { type: 'SIM_SET_COLOR_DIST'; distribution: ColorDistribution }
  | { type: 'SIM_SET_SEED'; seed: number }
  | { type: 'BOX_GENERATE'; color?: BoxColor }
  | { type: 'CONVEYOR_TOGGLE' }
  | { type: 'CONVEYOR_SET_SPEED'; speed: number }
  | { type: 'SCANNER_TOGGLE' }
  | { type: 'LOADER_TOGGLE' }
  | { type: 'TRUCK_SET_MODE'; mode: TruckOperatingMode }
  | { type: 'TRUCK_TOGGLE_HEADLIGHTS' }
  | { type: 'TRUCK_SET_CAPACITY'; capacity: number }
  | { type: 'TRUCK_SET_CHARGING_THRESHOLD'; thresholdPct: number }
  | { type: 'TRUCK_SET_BATTERY'; batteryPct: number }
  | { type: 'TRUCK_DISPATCH'; target: ZoneId | 'LOADING_DOCK' | 'CHARGING_STATION' }
  | { type: 'TRUCK_MANUAL_LOAD' }
  | { type: 'TRUCK_MANUAL_UNLOAD' }
  | { type: 'TRUCK_STOP' }
  | { type: 'TRUCK_RESUME' }
  | { type: 'OBSTACLE_TOGGLE'; id: string }
  | { type: 'FAULT_INJECT'; fault: FaultType }
  | { type: 'FAULT_CLEAR_ALL' }
  | { type: 'ALERT_RESOLVE'; id: string };

export interface FactorySnapshot {
  runState: SimulationRunState;
  speedMultiplier: number;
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
  batches?: BatchEntity[];
  obstacles: ObstacleEntity[];
  deliveryHistory: DeliveryRecord[];
  telemetryHistory: TelemetrySample[];
  alerts: FactoryAlert[];
  metrics: FactoryMetrics;
}
