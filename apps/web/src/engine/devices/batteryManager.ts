import type { TruckState } from '@twinforge/shared-types';

export const CRITICAL_BATTERY_PCT = 5;
export const FULL_CHARGE_TARGET_PCT = 96;

/**
 * Computes realistic battery drain based on distance driven and carried box payload.
 */
export function drainBattery(
  currentPct: number,
  distanceMeters: number,
  carriedBoxCount: number,
  dtSec: number
): { nextBatteryPct: number; energyDeltaKwh: number } {
  // Base standby avionics + traction power weighted by cargo load
  const tractionDrain = distanceMeters * (0.28 + carriedBoxCount * 0.04);
  const idleDrain = dtSec * 0.02;
  const totalDrainPct = tractionDrain + idleDrain;

  const nextBatteryPct = Math.max(0, Number((currentPct - totalDrainPct).toFixed(2)));
  // Assume a 12 kWh AGV battery pack
  const energyDeltaKwh = (totalDrainPct / 100) * 12;

  return { nextBatteryPct, energyDeltaKwh };
}

export function chargeBattery(currentPct: number, dtSec: number): number {
  return Math.min(100, Number((currentPct + dtSec * 6.5).toFixed(2)));
}

export function needsCharging(truck: TruckState): boolean {
  return truck.batteryPct <= truck.chargingThresholdPct;
}

export function isCriticallyLowBattery(truck: TruckState): boolean {
  return truck.batteryPct <= CRITICAL_BATTERY_PCT;
}
