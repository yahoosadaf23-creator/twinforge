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
export type DataSourceMode = 'LOCAL_MOCK' | 'AWS_CONNECTED';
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
  role: 'ADMIN' | 'OPERATOR' | 'VIEWER';
  authProvider: 'LOCAL_MOCK' | 'COGNITO';
}
