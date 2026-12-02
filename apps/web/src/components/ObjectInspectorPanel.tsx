import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BatteryCharging,
  Box,
  Cpu,
  Monitor,
  ScanLine,
  Truck,
  Warehouse,
  X,
} from 'lucide-react';
import { useFactoryStore } from '../store/useFactoryStore';
import { BOX_COLOR_HEX } from '../services/seededRng';

const MetricRow: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex items-center justify-between border-b border-[#E2E8F0] py-2 text-xs">
    <span className="text-[#64748B]">{label}</span>
    <span className="font-mono font-semibold text-[#172B4D]">{value}</span>
  </div>
);

export const ObjectInspectorPanel: React.FC = () => {
  const selectedEntity = useFactoryStore((s) => s.selectedEntity);
  const selectEntity = useFactoryStore((s) => s.selectEntity);
  const conveyor = useFactoryStore((s) => s.conveyor);
  const scanner = useFactoryStore((s) => s.scanner);
  const loader = useFactoryStore((s) => s.loader);
  const truck = useFactoryStore((s) => s.truck);
  const zones = useFactoryStore((s) => s.zones);
  const chargingStation = useFactoryStore((s) => s.chargingStation);
  const controlStation = useFactoryStore((s) => s.controlStation);
  const boxes = useFactoryStore((s) => s.boxes);

  const toggleConveyor = useFactoryStore((s) => s.toggleConveyor);
  const setConveyorSpeed = useFactoryStore((s) => s.setConveyorSpeed);
  const toggleScanner = useFactoryStore((s) => s.toggleScanner);
  const toggleLoader = useFactoryStore((s) => s.toggleLoader);
  const dispatchTruckPreview = useFactoryStore((s) => s.dispatchTruckPreview);
  const setTruckCapacity = useFactoryStore((s) => s.setTruckCapacity);
  const setChargingThreshold = useFactoryStore((s) => s.setChargingThreshold);
  const setTruckBatteryLevel = useFactoryStore((s) => s.setTruckBatteryLevel);
  const manualLoadTruck = useFactoryStore((s) => s.manualLoadTruck);
  const manualUnloadTruck = useFactoryStore((s) => s.manualUnloadTruck);
  const stopTruck = useFactoryStore((s) => s.stopTruck);

  const renderContent = () => {
    if (!selectedEntity) return null;

    switch (selectedEntity.kind) {
      case 'CONVEYOR':
        return (
          <>
            <div className="flex items-center gap-2 text-[#2563EB]">
              <Cpu className="h-4 w-4" />
              <h3 className="text-sm font-bold text-[#172B4D]">{conveyor.name}</h3>
            </div>
            <div className="mt-3">
              <MetricRow label="Status" value={conveyor.status} />
              <MetricRow label="Belt Speed" value={`${conveyor.speedMetersPerSec.toFixed(1)} m/s`} />
              <MetricRow label="Motor Temp" value={`${conveyor.motorTempC.toFixed(1)} °C`} />
              <MetricRow label="Boxes Processed" value={conveyor.boxesProcessed} />
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 flex justify-between text-[11px] text-[#64748B]">
                  <span>Conveyor Speed</span>
                  <span className="font-mono font-semibold text-[#172B4D]">
                    {conveyor.speedMetersPerSec.toFixed(1)} m/s
                  </span>
                </label>
                <input
                  type="range"
                  min={0.5}
                  max={5.0}
                  step={0.1}
                  value={conveyor.speedMetersPerSec}
                  onChange={(e) => setConveyorSpeed(Number(e.target.value))}
                  className="w-full accent-[#2563EB]"
                />
              </div>
              <button
                type="button"
                onClick={toggleConveyor}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] py-2 text-xs font-semibold text-[#172B4D] hover:bg-slate-200/70"
              >
                {conveyor.status === 'RUNNING' ? 'Stop Conveyor' : 'Start Conveyor'}
              </button>
            </div>
          </>
        );

      case 'SCANNER':
        return (
          <>
            <div className="flex items-center gap-2 text-[#2563EB]">
              <ScanLine className="h-4 w-4" />
              <h3 className="text-sm font-bold text-[#172B4D]">{scanner.name}</h3>
            </div>
            <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
              Mode: <span className="font-mono font-semibold">{scanner.sensorMode}</span> (Software RGB sensor)
            </p>
            <div className="mt-3">
              <MetricRow label="Status" value={scanner.status} />
              <MetricRow label="Detected Colour" value={scanner.lastDetectedColor ?? '—'} />
              <MetricRow
                label="RGB Values"
                value={
                  scanner.lastRgb ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm border border-[#E2E8F0]"
                        style={{
                          backgroundColor: `rgb(${scanner.lastRgb.r}, ${scanner.lastRgb.g}, ${scanner.lastRgb.b})`,
                        }}
                      />
                      {`(${scanner.lastRgb.r}, ${scanner.lastRgb.g}, ${scanner.lastRgb.b})`}
                    </span>
                  ) : (
                    '—'
                  )
                }
              />
              <MetricRow
                label="Confidence Score"
                value={
                  scanner.lastConfidence !== null
                    ? `${Math.round(scanner.lastConfidence * 100)}%`
                    : '—'
                }
              />
              <MetricRow label="Total Boxes Scanned" value={scanner.totalScanned} />
              <MetricRow label="Total Rejected" value={scanner.totalRejected} />
            </div>
            <button
              type="button"
              onClick={toggleScanner}
              className="mt-4 w-full rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] py-2 text-xs font-semibold text-[#172B4D] hover:bg-slate-200/70"
            >
              {scanner.status === 'RUNNING' ? 'Disable Scanner' : 'Enable Scanner'}
            </button>
          </>
        );

      case 'LOADER':
        return (
          <>
            <div className="flex items-center gap-2 text-[#F59E0B]">
              <Cpu className="h-4 w-4" />
              <h3 className="text-sm font-bold text-[#172B4D]">{loader.name}</h3>
            </div>
            <div className="mt-3">
              <MetricRow label="Status" value={loader.status} />
              <MetricRow label="Staging Queue" value={`${loader.stagingCount} boxes`} />
              <MetricRow label="Total Transferred" value={loader.totalLoaded} />
            </div>
            <button
              type="button"
              onClick={toggleLoader}
              className="mt-4 w-full rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] py-2 text-xs font-semibold text-[#172B4D] hover:bg-slate-200/70"
            >
              {loader.status === 'RUNNING' ? 'Stop Loader' : 'Start Loader'}
            </button>
          </>
        );

      case 'TRUCK':
        return (
          <>
            <div className="flex items-center gap-2 text-[#2563EB]">
              <Truck className="h-4 w-4" />
              <h3 className="text-sm font-bold text-[#172B4D]">{truck.name}</h3>
            </div>
            <div className="mt-3">
              <MetricRow label="Status" value={truck.status} />
              <MetricRow label="Operating Mode" value={truck.mode} />
              <MetricRow label="Battery" value={`${truck.batteryPct.toFixed(1)}%`} />
              <MetricRow
                label="Position (X, Z)"
                value={`(${truck.position.x.toFixed(1)}, ${truck.position.z.toFixed(1)})`}
              />
              <MetricRow label="Speed" value={`${truck.speed.toFixed(1)} m/s`} />
              <MetricRow
                label="Carried / Capacity"
                value={`${truck.carriedBoxIds.length} / ${truck.loadCapacity}`}
              />
              <MetricRow label="Distance Driven" value={`${truck.totalDistanceMeters.toFixed(1)} m`} />
              <MetricRow label="Destination" value={truck.currentDestination ?? 'NONE'} />
            </div>

            <div className="mt-3 space-y-2.5 border-t border-[#E2E8F0] pt-3">
              <div>
                <label className="flex justify-between text-[11px] text-[#64748B]">
                  <span>Load Capacity</span>
                  <span className="font-mono font-semibold text-[#172B4D]">{truck.loadCapacity} boxes</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={1}
                  value={truck.loadCapacity}
                  onChange={(e) => setTruckCapacity(Number(e.target.value))}
                  className="w-full accent-[#2563EB]"
                />
              </div>
              <div>
                <label className="flex justify-between text-[11px] text-[#64748B]">
                  <span>Charging Threshold</span>
                  <span className="font-mono font-semibold text-[#172B4D]">{truck.chargingThresholdPct}%</span>
                </label>
                <input
                  type="range"
                  min={10}
                  max={50}
                  step={5}
                  value={truck.chargingThresholdPct}
                  onChange={(e) => setChargingThreshold(Number(e.target.value))}
                  className="w-full accent-[#2563EB]"
                />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => dispatchTruckPreview('RED_ZONE')}
                className="rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-2 py-1.5 text-[11px] font-semibold text-[#172B4D] hover:bg-slate-200/70"
              >
                A* → Red
              </button>
              <button
                type="button"
                onClick={() => dispatchTruckPreview('CHARGING_STATION')}
                className="rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-2 py-1.5 text-[11px] font-semibold text-[#172B4D] hover:bg-slate-200/70"
              >
                A* → Charge
              </button>
              <button
                type="button"
                onClick={manualLoadTruck}
                className="rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-2 py-1.5 text-[11px] font-semibold text-[#172B4D] hover:bg-slate-200/70"
              >
                Load Boxes
              </button>
              <button
                type="button"
                onClick={manualUnloadTruck}
                className="rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-2 py-1.5 text-[11px] font-semibold text-[#172B4D] hover:bg-slate-200/70"
              >
                Unload Here
              </button>
              <button
                type="button"
                onClick={() => setTruckBatteryLevel(18)}
                className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
              >
                Test Low Bat
              </button>
              <button
                type="button"
                onClick={stopTruck}
                className="rounded-lg border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-100"
              >
                Stop Truck
              </button>
            </div>
          </>
        );

      case 'STORAGE_ZONE': {
        const zone = zones[selectedEntity.id];
        return (
          <>
            <div className="flex items-center gap-2">
              <Warehouse className="h-4 w-4" style={{ color: BOX_COLOR_HEX[zone.color] }} />
              <h3 className="text-sm font-bold text-[#172B4D]">{zone.name}</h3>
            </div>
            <div className="mt-3">
              <MetricRow label="Assigned Colour" value={zone.color} />
              <MetricRow label="Number of Boxes" value={zone.boxCount} />
              <MetricRow label="Available Capacity" value={zone.capacity - zone.boxCount} />
              <MetricRow label="Total Capacity" value={zone.capacity} />
            </div>
          </>
        );
      }

      case 'CHARGING_STATION':
        return (
          <>
            <div className="flex items-center gap-2 text-[#16A34A]">
              <BatteryCharging className="h-4 w-4" />
              <h3 className="text-sm font-bold text-[#172B4D]">{chargingStation.name}</h3>
            </div>
            <div className="mt-3">
              <MetricRow label="Status" value={chargingStation.status} />
              <MetricRow label="Occupied" value={chargingStation.isOccupied ? 'YES' : 'NO'} />
              <MetricRow label="Output Power" value={`${chargingStation.outputKw} kW`} />
            </div>
          </>
        );

      case 'CONTROL_STATION':
        return (
          <>
            <div className="flex items-center gap-2 text-[#2563EB]">
              <Monitor className="h-4 w-4" />
              <h3 className="text-sm font-bold text-[#172B4D]">{controlStation.name}</h3>
            </div>
            <div className="mt-3">
              <MetricRow label="Active Operators" value={controlStation.activeOperators} />
              <MetricRow label="Telemetry Rate" value={`${controlStation.telemetryRateHz} Hz`} />
              <MetricRow label="Twin Sync Target" value="AWS IoT TwinMaker" />
            </div>
          </>
        );

      case 'BOX': {
        const box = boxes.find((b) => b.id === selectedEntity.id);
        if (!box) {
          return <p className="text-xs text-[#64748B]">Box is no longer in active scene.</p>;
        }
        return (
          <>
            <div className="flex items-center gap-2">
              <Box className="h-4 w-4" style={{ color: BOX_COLOR_HEX[box.trueColor] }} />
              <h3 className="text-sm font-bold text-[#172B4D]">{box.id}</h3>
            </div>
            <div className="mt-3">
              <MetricRow label="Status" value={box.status} />
              <MetricRow label="True Colour" value={box.trueColor} />
              <MetricRow label="Detected Colour" value={box.detectedColor ?? 'Pending scan'} />
              <MetricRow
                label="Sampled RGB"
                value={
                  box.sampledRgb
                    ? `(${box.sampledRgb.r}, ${box.sampledRgb.g}, ${box.sampledRgb.b})`
                    : '—'
                }
              />
              <MetricRow
                label="Confidence"
                value={box.confidence !== null ? `${Math.round(box.confidence * 100)}%` : '—'}
              />
              <MetricRow label="Weight" value={`${box.weightKg.toFixed(1)} kg`} />
              <MetricRow
                label="Location"
                value={`(${box.position.x.toFixed(1)}, ${box.position.z.toFixed(1)})`}
              />
              <MetricRow label="Destination" value={box.destinationZone ?? 'Unassigned'} />
              <MetricRow label="Created (Sim)" value={`${box.createdSimSec.toFixed(1)}s`} />
              {box.deliveredSimSec !== undefined && (
                <MetricRow label="Delivered (Sim)" value={`${box.deliveredSimSec.toFixed(1)}s`} />
              )}
            </div>
          </>
        );
      }
    }
  };

  return (
    <AnimatePresence>
      {selectedEntity && (
        <motion.aside
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 20 }}
          transition={{ duration: 0.16 }}
          className="flex w-80 shrink-0 flex-col overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-sm"
        >
          <div className="mb-3 flex items-center justify-between border-b border-[#E2E8F0] pb-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
              3D Object Inspector
            </span>
            <button
              type="button"
              onClick={() => selectEntity(null)}
              className="rounded-lg p-1 text-[#64748B] hover:bg-[#F4F7FB] hover:text-[#172B4D]"
              aria-label="Close inspector"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {renderContent()}
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
