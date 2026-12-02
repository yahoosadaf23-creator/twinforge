import type { BoxColor, ObstacleEntity, Vec3, ZoneId } from '@twinforge/shared-types';

/**
 * Single source of truth for warehouse geometry and coordinates (meters).
 * Floor spans X: [-22, +22] (44m), Z: [-16, +16] (32m).
 */
export const WAREHOUSE_DIMENSIONS = {
  width: 44,
  depth: 32,
  wallHeight: 9.5,
} as const;

export const CONVEYOR_GEOMETRY = {
  startX: -12.5,
  endX: 1.5,
  length: 14,
  z: -9,
  beltY: 1.05,
  width: 1.5,
  scannerProgress: 0.52, // Scanner sits at x = -5.22
} as const;

export const BOX_GENERATOR_POS: Vec3 = { x: -14.2, y: 0, z: -9 };
export const LOADER_POS: Vec3 = { x: 2.8, y: 0, z: -9 };
export const STAGING_DOCK_POS: Vec3 = { x: 4.5, y: 0.55, z: -9 };
export const REJECTION_AREA_POS: Vec3 = { x: -5.2, y: 0.4, z: -12.6 };
export const TRUCK_DOCK_POS: Vec3 = { x: 7.4, y: 0, z: -9 };
export const CHARGING_STATION_POS: Vec3 = { x: -14.5, y: 0, z: 8.5 };
export const CONTROL_STATION_POS: Vec3 = { x: -14.5, y: 0, z: 0.5 };

export const STORAGE_ZONE_CONFIG: Array<{
  id: ZoneId;
  name: string;
  color: BoxColor;
  position: Vec3;
  capacity: number;
}> = [
  {
    id: 'RED_ZONE',
    name: 'Red Storage Zone',
    color: 'RED',
    position: { x: 14.5, y: 0, z: -9.5 },
    capacity: 24,
  },
  {
    id: 'BLUE_ZONE',
    name: 'Blue Storage Zone',
    color: 'BLUE',
    position: { x: 14.5, y: 0, z: -1.5 },
    capacity: 24,
  },
  {
    id: 'GREEN_ZONE',
    name: 'Green Storage Zone',
    color: 'GREEN',
    position: { x: 14.5, y: 0, z: 6.5 },
    capacity: 24,
  },
  {
    id: 'YELLOW_ZONE',
    name: 'Yellow Storage Zone',
    color: 'YELLOW',
    position: { x: 4.5, y: 0, z: 9.5 },
    capacity: 24,
  },
];

export const COLOR_TO_ZONE: Record<BoxColor, ZoneId> = {
  RED: 'RED_ZONE',
  BLUE: 'BLUE_ZONE',
  GREEN: 'GREEN_ZONE',
  YELLOW: 'YELLOW_ZONE',
};

/**
 * Designated AGV aisle waypoints connecting dock, charging, and storage zones.
 */
export const AGV_AISLE_PATHS: Vec3[][] = [
  // Main horizontal spine at z = -4.5 and z = +3.5
  [
    { x: 7.4, y: 0.03, z: -9 },
    { x: 7.4, y: 0.03, z: 9.5 },
    { x: 4.5, y: 0.03, z: 9.5 },
  ],
  [
    { x: 7.4, y: 0.03, z: -9.5 },
    { x: 14.5, y: 0.03, z: -9.5 },
  ],
  [
    { x: 7.4, y: 0.03, z: -1.5 },
    { x: 14.5, y: 0.03, z: -1.5 },
  ],
  [
    { x: 7.4, y: 0.03, z: 6.5 },
    { x: 14.5, y: 0.03, z: 6.5 },
  ],
  [
    { x: 7.4, y: 0.03, z: 8.5 },
    { x: -14.5, y: 0.03, z: 8.5 },
  ],
];

export function conveyorProgressToX(progress: number): number {
  return (
    CONVEYOR_GEOMETRY.startX +
    Math.max(0, Math.min(1, progress)) * CONVEYOR_GEOMETRY.length
  );
}

/**
 * Target parking coordinates for the AGV truck at each warehouse station/zone.
 * Positioned safely in front of racks/chargers so the truck does not clip structures.
 */
export function getTruckDestinationCoords(
  target: ZoneId | 'LOADING_DOCK' | 'CHARGING_STATION'
): Vec3 {
  if (target === 'LOADING_DOCK') return { ...TRUCK_DOCK_POS };
  if (target === 'CHARGING_STATION') {
    return { x: CHARGING_STATION_POS.x + 2.6, y: 0, z: CHARGING_STATION_POS.z };
  }
  const zone = STORAGE_ZONE_CONFIG.find((z) => z.id === target);
  if (!zone) return { ...TRUCK_DOCK_POS };
  if (target === 'YELLOW_ZONE') {
    return { x: zone.position.x, y: 0, z: zone.position.z - 3.2 };
  }
  return { x: zone.position.x - 3.2, y: 0, z: zone.position.z };
}

/**
 * Local cargo bed slot offsets (relative to truck center) for up to 6 boxes.
 */
export const TRUCK_CARGO_SLOTS: Vec3[] = [
  { x: -0.4, y: 1.2, z: -0.2 },
  { x: 0.4, y: 1.2, z: -0.2 },
  { x: -0.4, y: 1.2, z: -0.95 },
  { x: 0.4, y: 1.2, z: -0.95 },
  { x: -0.4, y: 1.78, z: -0.58 },
  { x: 0.4, y: 1.78, z: -0.58 },
];

export function computeTruckCargoWorldPos(
  truckPos: Vec3,
  truckRotY: number,
  slotIndex: number
): Vec3 {
  const slot = TRUCK_CARGO_SLOTS[slotIndex % TRUCK_CARGO_SLOTS.length];
  const stackLevel = Math.floor(slotIndex / TRUCK_CARGO_SLOTS.length);
  const cos = Math.cos(truckRotY);
  const sin = Math.sin(truckRotY);
  return {
    x: truckPos.x + slot.x * cos + slot.z * sin,
    y: slot.y + stackLevel * 0.58,
    z: truckPos.z - slot.x * sin + slot.z * cos,
  };
}

/**
 * Computes neat stacked 3D slot position inside a colour storage bay.
 */
export function computeZoneBoxWorldPos(zoneId: ZoneId, indexInZone: number): Vec3 {
  const zone = STORAGE_ZONE_CONFIG.find((z) => z.id === zoneId)!;
  const col = indexInZone % 3;
  const row = Math.floor(indexInZone / 3) % 4;
  const layer = Math.floor(indexInZone / 12);
  return {
    x: zone.position.x - 0.9 + col * 0.82,
    y: 0.34 + layer * 0.58,
    z: zone.position.z - 1.2 + row * 0.8,
  };
}

export const INITIAL_OBSTACLES: ObstacleEntity[] = [
  {
    id: 'obs-spine-north',
    label: 'Aisle Barrier (Main Spine)',
    position: { x: 8.0, y: 0, z: -5.0 },
    active: false,
  },
  {
    id: 'obs-south-lane',
    label: 'Maintenance Cone (South Lane)',
    position: { x: -2.0, y: 0, z: 8.5 },
    active: false,
  },
];
