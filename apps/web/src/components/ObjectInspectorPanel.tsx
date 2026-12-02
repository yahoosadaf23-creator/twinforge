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
  <div className="flex items-center justify-between border-b border-navy-800 py-1.5 text-xs">
    <span className="text-slate-400">{label}</span>
    <span className="font-mono font-medium text-slate-100">{value}</span>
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
            <div className="flex items-center gap-2 text-telemetry-cyan">
              <Cpu className="h-4 w-4" />
              <h3 className="text-sm font-semibold text-white">{conveyor.name}</h3>
            </div>
            <div className="mt-3 space-y-0.5">
              <MetricRow label="Status" value={conveyor.status} />
              <MetricRow label="Belt Speed" value={`${conveyor.speedMetersPerSec.toFixed(1)} m/s`} />
              <MetricRow label="Motor Temp" value={`${conveyor.motorTempC.toFixed(1)} °C`} />
              <MetricRow label="Boxes Processed" value={conveyor.boxesProcessed} />
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 flex justify-between text-[11px] text-slate-400">
                  <span>Conveyor Speed</span>
                  <span className="font-mono text-slate-200">{conveyor.speedMetersPerSec.toFixed(1)} m/s</span>
                </label>
                <input
                  type="range"
                  min={0.5}
                  max={5.0}
                  step={0.1}
                  value={conveyor.speedMetersPerSec}
                  onChange={(e) => setConveyorSpeed(Number(e.target.value))}
                  className="w-full accent-aws-orange"
                />
              </div>
              <button
                type="button"
                onClick={toggleConveyor}
                className="w-full rounded-lg bg-navy-800 py-1.5 text-xs font-semibold text-white ring-1 ring-navy-700 hover:bg-navy-700"
              >
                {conveyor.status === 'RUNNING' ? 'Stop Conveyor' : 'Start Conveyor'}
              </button>
            </div>
          </>
        );

      case 'SCANNER':
        return (
          <>
            <div className="flex items-center gap-2 text-telemetry-cyan">
              <ScanLine className="h-4 w-4" />
              <h3 className="text-sm font-semibold text-white">{scanner.name}</h3>
            </div>
            <p className="mt-1 rounded bg-navy-800/80 px-2 py-1 text-[11px] text-slate-300">
              Mode: <span className="font-mono text-aws-orange">{scanner.sensorMode}</span> (Software RGB sensor; no physical camera)
            </p>
            <div className="mt-3 space-y-0.5">
              <MetricRow label="Status" value={scanner.status} />
              <MetricRow
                label="Detected Colour"
                value={scanner.lastDetectedColor ?? '—'}
              />
              <MetricRow
                label="RGB Values"
                value={
                  scanner.lastRgb ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm border border-white/30"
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
              className="mt-4 w-full rounded-lg bg-navy-800 py-1.5 text-xs font-semibold text-white ring-1 ring-navy-700 hover:bg-navy-700"
            >
              {scanner.status === 'RUNNING' ? 'Disable Scanner' : 'Enable Scanner'}
            </button>
          </>
        );

      case 'LOADER':
        return (
          <>
            <div className="flex items-center gap-2 text-aws-orange">
              <Cpu className="h-4 w-4" />
              <h3 className="text-sm font-semibold text-white">{loader.name}</h3>
            </div>
            <div className="mt-3 space-y-0.5">
              <MetricRow label="Status" value={loader.status} />
              <MetricRow label="Staging Queue" value={`${loader.stagingCount} boxes`} />
              <MetricRow label="Total Transferred" value={loader.totalLoaded} />
            </div>
            <button
              type="button"
              onClick={toggleLoader}
              className="mt-4 w-full rounded-lg bg-navy-800 py-1.5 text-xs font-semibold text-white ring-1 ring-navy-700 hover:bg-navy-700"
            >
              {loader.status === 'RUNNING' ? 'Stop Loader' : 'Start Loader'}
            </button>
          </>
        );

      case 'TRUCK':
        return (
          <>
            <div className="flex items-center gap-2 text-aws-orange">
              <Truck className="h-4 w-4" />
              <h3 className="text-sm font-semibold text-white">{truck.name}</h3>
            </div>
            <div className="mt-3 space-y-0.5">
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
              <MetricRow
                label="Destination"
                value={truck.currentDestination ?? 'NONE'}
              />
            </div>

            <div className="mt-3 space-y-2 border-t border-navy-800 pt-2">
              <div>
                <label className="flex justify-between text-[11px] text-slate-400">
                  <span>Load Capacity</span>
                  <span className="font-mono text-slate-200">{truck.loadCapacity} boxes</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={1}
                  value={truck.loadCapacity}
                  onChange={(e) => setTruckCapacity(Number(e.target.value))}
                  className="w-full accent-aws-orange"
                />
              </div>
              <div>
                <label className="flex justify-between text-[11px] text-slate-400">
                  <span>Charging Threshold</span>
                  <span className="font-mono text-slate-200">{truck.chargingThresholdPct}%</span>
                </label>
                <input
                  type="range"
                  min={10}
                  max={50}
                  step={5}
                  value={truck.chargingThresholdPct}
                  onChange={(e) => setChargingThreshold(Number(e.target.value))}
                  className="w-full accent-telemetry-cyan"
                />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => dispatchTruckPreview('RED_ZONE')}
                className="rounded bg-navy-800 px-2 py-1 text-[11px] text-slate-200 ring-1 ring-navy-700 hover:bg-navy-700"
              >
                A* → Red
              </button>
              <button
                type="button"
                onClick={() => dispatchTruckPreview('CHARGING_STATION')}
                className="rounded bg-navy-800 px-2 py-1 text-[11px] text-slate-200 ring-1 ring-navy-700 hover:bg-navy-700"
              >
                A* → Charge
              </button>
              <button
                type="button"
                onClick={manualLoadTruck}
                className="rounded bg-navy-800 px-2 py-1 text-[11px] text-slate-200 ring-1 ring-navy-700 hover:bg-navy-700"
              >
                Load Boxes
              </button>
              <button
                type="button"
                onClick={manualUnloadTruck}
                className="rounded bg-navy-800 px-2 py-1 text-[11px] text-slate-200 ring-1 ring-navy-700 hover:bg-navy-700"
              >
                Unload Here
              </button>
              <button
                type="button"
                onClick={() => setTruckBatteryLevel(18)}
                className="rounded bg-telemetry-yellow/20 px-2 py-1 text-[11px] text-telemetry-yellow ring-1 ring-telemetry-yellow/40 hover:bg-telemetry-yellow/30"
              >
                Test Low Bat
              </button>
              <button
                type="button"
                onClick={stopTruck}
                className="rounded bg-telemetry-red/20 px-2 py-1 text-[11px] text-telemetry-red ring-1 ring-telemetry-red/40 hover:bg-telemetry-red/30"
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
              <h3 className="text-sm font-semibold text-white">{zone.name}</h3>
            </div>
            <div className="mt-3 space-y-0.5">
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
            <div className="flex items-center gap-2 text-telemetry-green">
              <BatteryCharging className="h-4 w-4" />
              <h3 className="text-sm font-semibold text-white">{chargingStation.name}</h3>
            </div>
            <div className="mt-3 space-y-0.5">
              <MetricRow label="Status" value={chargingStation.status} />
              <MetricRow label="Occupied" value={chargingStation.isOccupied ? 'YES' : 'NO'} />
              <MetricRow label="Output Power" value={`${chargingStation.outputKw} kW`} />
            </div>
          </>
        );

      case 'CONTROL_STATION':
        return (
          <>
            <div className="flex items-center gap-2 text-telemetry-cyan">
              <Monitor className="h-4 w-4" />
              <h3 className="text-sm font-semibold text-white">{controlStation.name}</h3>
            </div>
            <div className="mt-3 space-y-0.5">
              <MetricRow label="Active Operators" value={controlStation.activeOperators} />
              <MetricRow label="Telemetry Rate" value={`${controlStation.telemetryRateHz} Hz`} />
              <MetricRow label="Digital Twin Sync" value="Phase 5 (TwinMaker)" />
            </div>
          </>
        );

      case 'BOX': {
        const box = boxes.find((b) => b.id === selectedEntity.id);
        if (!box) {
          return <p className="text-xs text-slate-400">Box is no longer in active scene.</p>;
        }
        return (
          <>
            <div className="flex items-center gap-2">
              <Box className="h-4 w-4" style={{ color: BOX_COLOR_HEX[box.trueColor] }} />
              <h3 className="text-sm font-semibold text-white">{box.id}</h3>
            </div>
            <div className="mt-3 space-y-0.5">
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
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: 0.18 }}
          className="pointer-events-auto w-80 rounded-xl border border-navy-700 bg-navy-900/95 p-4 shadow-2xl backdrop-blur-md"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-telemetry-cyan">
              3D Object Inspector
            </span>
            <button
              type="button"
              onClick={() => selectEntity(null)}
              className="rounded p-1 text-slate-400 hover:bg-navy-800 hover:text-white"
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
