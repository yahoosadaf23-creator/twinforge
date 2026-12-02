import type { StorageZoneState, ZoneId } from '@twinforge/shared-types';

export function hasZoneCapacity(zone: StorageZoneState, additional = 1): boolean {
  return zone.boxCount + additional <= zone.capacity;
}

export function getAvailableZoneCapacity(zone: StorageZoneState): number {
  return Math.max(0, zone.capacity - zone.boxCount);
}

export function reserveSpaceCount(
  zones: Record<ZoneId, StorageZoneState>,
  zoneId: ZoneId,
  pendingOnTruckForZone: number
): number {
  return Math.max(0, zones[zoneId].capacity - zones[zoneId].boxCount - pendingOnTruckForZone);
}
