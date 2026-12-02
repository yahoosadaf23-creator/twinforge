import React from 'react';
import {
  AlertOctagon,
  Camera,
  Eye,
  Lightbulb,
  Navigation,
  PackagePlus,
  Pause,
  Play,
  Power,
  RotateCcw,
  ScanLine,
  Truck,
} from 'lucide-react';
import type { CameraPreset, ZoneId } from '@twinforge/shared-types';
import { useFactoryStore } from '../store/useFactoryStore';

const SPEED_OPTIONS = [0.5, 1, 2, 4];

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'isometric', label: 'Isometric' },
  { id: 'top', label: 'Top View' },
  { id: 'orbit', label: 'Free Orbit' },
  { id: 'follow-truck', label: 'Follow Truck' },
];

export const SimulationToolbar: React.FC = () => {
  const runState = useFactoryStore((s) => s.runState);
  const speedMultiplier = useFactoryStore((s) => s.speedMultiplier);
  const autoSpawnEnabled = useFactoryStore((s) => s.autoSpawnEnabled);
  const conveyor = useFactoryStore((s) => s.conveyor);
  const scanner = useFactoryStore((s) => s.scanner);
  const loader = useFactoryStore((s) => s.loader);
  const truck = useFactoryStore((s) => s.truck);
  const obstacles = useFactoryStore((s) => s.obstacles);
  const cameraPreset = useFactoryStore((s) => s.cameraPreset);

  const startSimulation = useFactoryStore((s) => s.startSimulation);
  const pauseSimulation = useFactoryStore((s) => s.pauseSimulation);
  const resumeSimulation = useFactoryStore((s) => s.resumeSimulation);
  const resetSimulation = useFactoryStore((s) => s.resetSimulation);
  const setSpeedMultiplier = useFactoryStore((s) => s.setSpeedMultiplier);
  const generateBox = useFactoryStore((s) => s.generateBox);
  const toggleAutoSpawn = useFactoryStore((s) => s.toggleAutoSpawn);
  const toggleConveyor = useFactoryStore((s) => s.toggleConveyor);
  const toggleScanner = useFactoryStore((s) => s.toggleScanner);
  const toggleLoader = useFactoryStore((s) => s.toggleLoader);
  const setTruckMode = useFactoryStore((s) => s.setTruckMode);
  const toggleTruckHeadlights = useFactoryStore((s) => s.toggleTruckHeadlights);
  const dispatchTruckPreview = useFactoryStore((s) => s.dispatchTruckPreview);
  const manualLoadTruck = useFactoryStore((s) => s.manualLoadTruck);
  const manualUnloadTruck = useFactoryStore((s) => s.manualUnloadTruck);
  const toggleObstacle = useFactoryStore((s) => s.toggleObstacle);
  const setCameraPreset = useFactoryStore((s) => s.setCameraPreset);

  const spineObstacle = obstacles.find((o) => o.id === 'obs-spine-north');

  return (
    <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-navy-700/90 bg-navy-900/92 px-3 py-2 shadow-2xl backdrop-blur-md">
      {/* Lifecycle Controls */}
      <div className="flex items-center gap-1.5 border-r border-navy-700 pr-2.5">
        {runState === 'IDLE' && (
          <button
            type="button"
            onClick={startSimulation}
            className="flex items-center gap-1.5 rounded-lg bg-telemetry-green px-3 py-1.5 text-xs font-semibold text-navy-950 transition hover:brightness-110"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Start
          </button>
        )}
        {runState === 'RUNNING' && (
          <button
            type="button"
            onClick={pauseSimulation}
            className="flex items-center gap-1.5 rounded-lg bg-telemetry-yellow px-3 py-1.5 text-xs font-semibold text-navy-950 transition hover:brightness-110"
          >
            <Pause className="h-3.5 w-3.5 fill-current" />
            Pause
          </button>
        )}
        {runState === 'PAUSED' && (
          <button
            type="button"
            onClick={resumeSimulation}
            className="flex items-center gap-1.5 rounded-lg bg-telemetry-green px-3 py-1.5 text-xs font-semibold text-navy-950 transition hover:brightness-110"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Resume
          </button>
        )}

        <button
          type="button"
          onClick={resetSimulation}
          className="flex items-center gap-1 rounded-lg border border-navy-700 bg-navy-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      {/* Box Generation */}
      <div className="flex items-center gap-1.5 border-r border-navy-700 pr-2.5">
        <button
          type="button"
          onClick={() => generateBox()}
          className="flex items-center gap-1.5 rounded-lg bg-aws-orange px-2.5 py-1.5 text-xs font-semibold text-navy-950 transition hover:brightness-110"
        >
          <PackagePlus className="h-3.5 w-3.5" />
          Generate Box
        </button>

        <button
          type="button"
          onClick={toggleAutoSpawn}
          className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
            autoSpawnEnabled
              ? 'border-telemetry-cyan/50 bg-telemetry-cyan/15 text-telemetry-cyan'
              : 'border-navy-700 bg-navy-800 text-slate-400'
          }`}
          title="Toggle automatic box generation while simulation runs"
        >
          Auto: {autoSpawnEnabled ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Simulation Speed */}
      <div className="flex items-center gap-1 border-r border-navy-700 pr-2.5">
        <span className="mr-1 text-[11px] font-medium text-slate-400">Speed</span>
        {SPEED_OPTIONS.map((spd) => (
          <button
            key={spd}
            type="button"
            onClick={() => setSpeedMultiplier(spd)}
            className={`rounded px-1.5 py-1 font-mono text-[11px] font-semibold transition ${
              speedMultiplier === spd
                ? 'bg-telemetry-cyan text-navy-950'
                : 'bg-navy-800 text-slate-300 hover:bg-navy-700'
            }`}
          >
            {spd}x
          </button>
        ))}
      </div>

      {/* Machine Controls */}
      <div className="flex items-center gap-1 border-r border-navy-700 pr-2.5">
        <button
          type="button"
          onClick={toggleConveyor}
          className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
            conveyor.status === 'RUNNING'
              ? 'border-telemetry-green/40 bg-telemetry-green/15 text-telemetry-green'
              : 'border-telemetry-red/40 bg-telemetry-red/15 text-telemetry-red'
          }`}
          title="Start/Stop Conveyor Belt"
        >
          <Power className="h-3 w-3" />
          Belt
        </button>
        <button
          type="button"
          onClick={toggleScanner}
          className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
            scanner.status === 'RUNNING'
              ? 'border-telemetry-green/40 bg-telemetry-green/15 text-telemetry-green'
              : 'border-telemetry-red/40 bg-telemetry-red/15 text-telemetry-red'
          }`}
          title="Start/Stop RGB Scanner"
        >
          <ScanLine className="h-3 w-3" />
          Scan
        </button>
        <button
          type="button"
          onClick={toggleLoader}
          className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
            loader.status === 'RUNNING'
              ? 'border-telemetry-green/40 bg-telemetry-green/15 text-telemetry-green'
              : 'border-telemetry-red/40 bg-telemetry-red/15 text-telemetry-red'
          }`}
          title="Start/Stop Automated Loader"
        >
          <Power className="h-3 w-3" />
          Load
        </button>
      </div>

      {/* Truck & Obstacle Controls */}
      <div className="flex items-center gap-1.5 border-r border-navy-700 pr-2.5">
        <button
          type="button"
          onClick={() => setTruckMode(truck.mode === 'AUTO' ? 'MANUAL' : 'AUTO')}
          className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
            truck.mode === 'AUTO'
              ? 'border-aws-orange/40 bg-aws-orange/15 text-aws-orange'
              : 'border-telemetry-cyan/40 bg-telemetry-cyan/15 text-telemetry-cyan'
          }`}
          title="Switch Truck Operating Mode"
        >
          <Truck className="h-3 w-3" />
          {truck.mode}
        </button>

        <button
          type="button"
          onClick={toggleTruckHeadlights}
          className={`rounded-lg border p-1.5 transition ${
            truck.headlightsOn
              ? 'border-telemetry-yellow/50 bg-telemetry-yellow/15 text-telemetry-yellow'
              : 'border-navy-700 bg-navy-800 text-slate-400'
          }`}
          title="Toggle Truck Headlights"
        >
          <Lightbulb className="h-3.5 w-3.5" />
        </button>

        {spineObstacle && (
          <button
            type="button"
            onClick={() => toggleObstacle(spineObstacle.id)}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
              spineObstacle.active
                ? 'border-telemetry-yellow/60 bg-telemetry-yellow/20 text-telemetry-yellow'
                : 'border-navy-700 bg-navy-800 text-slate-300 hover:bg-navy-700'
            }`}
            title="Place or remove aisle obstacle to test A* rerouting"
          >
            <AlertOctagon className="h-3 w-3" />
            {spineObstacle.active ? 'Clear Aisle' : 'Block Aisle'}
          </button>
        )}

        {truck.mode === 'MANUAL' && (
          <>
            <div className="flex items-center gap-1">
              <Navigation className="h-3 w-3 text-slate-400" />
              <select
                aria-label="Dispatch truck destination"
                defaultValue=""
                onChange={(e) => {
                  const val = e.target.value as
                    | ZoneId
                    | 'LOADING_DOCK'
                    | 'CHARGING_STATION'
                    | '';
                  if (val) {
                    dispatchTruckPreview(val);
                    e.target.value = '';
                  }
                }}
                className="rounded-lg border border-navy-700 bg-navy-800 px-2 py-1 text-[11px] text-slate-200 focus:border-telemetry-cyan focus:outline-none"
              >
                <option value="" disabled>
                  Send Truck...
                </option>
                <option value="LOADING_DOCK">Loading Dock</option>
                <option value="RED_ZONE">Red Zone</option>
                <option value="BLUE_ZONE">Blue Zone</option>
                <option value="GREEN_ZONE">Green Zone</option>
                <option value="YELLOW_ZONE">Yellow Zone</option>
                <option value="CHARGING_STATION">Charging Bay</option>
              </select>
            </div>
            <button
              type="button"
              onClick={manualLoadTruck}
              className="rounded-lg bg-navy-800 px-2 py-1 text-[11px] text-slate-200 ring-1 ring-navy-700 hover:bg-navy-700"
            >
              Load
            </button>
            <button
              type="button"
              onClick={manualUnloadTruck}
              className="rounded-lg bg-navy-800 px-2 py-1 text-[11px] text-slate-200 ring-1 ring-navy-700 hover:bg-navy-700"
            >
              Unload
            </button>
          </>
        )}
      </div>

      {/* Camera Presets */}
      <div className="flex items-center gap-1">
        <Camera className="mr-0.5 h-3.5 w-3.5 text-slate-400" />
        {CAMERA_PRESETS.map((cam) => (
          <button
            key={cam.id}
            type="button"
            onClick={() => setCameraPreset(cam.id)}
            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
              cameraPreset === cam.id
                ? 'bg-telemetry-cyan/20 text-telemetry-cyan ring-1 ring-telemetry-cyan/50'
                : 'bg-navy-800 text-slate-300 hover:bg-navy-700'
            }`}
          >
            {cam.id === 'follow-truck' && <Eye className="h-3 w-3" />}
            {cam.label}
          </button>
        ))}
      </div>
    </div>
  );
};
