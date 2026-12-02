import React from 'react';
import {
  Camera,
  Eye,
  Gauge,
  PackagePlus,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { CameraPreset } from '@twinforge/shared-types';
import { useFactoryStore } from '../store/useFactoryStore';

const SPEED_OPTIONS = [0.5, 1, 2, 4];

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'isometric', label: 'Isometric' },
  { id: 'top', label: 'Top' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'follow-truck', label: 'Follow AGV' },
];

export const SimulationToolbar: React.FC = () => {
  const runState = useFactoryStore((s) => s.runState);
  const speedMultiplier = useFactoryStore((s) => s.speedMultiplier);
  const cameraPreset = useFactoryStore((s) => s.cameraPreset);

  const startSimulation = useFactoryStore((s) => s.startSimulation);
  const pauseSimulation = useFactoryStore((s) => s.pauseSimulation);
  const resumeSimulation = useFactoryStore((s) => s.resumeSimulation);
  const resetSimulation = useFactoryStore((s) => s.resetSimulation);
  const setSpeedMultiplier = useFactoryStore((s) => s.setSpeedMultiplier);
  const generateBox = useFactoryStore((s) => s.generateBox);
  const setCameraPreset = useFactoryStore((s) => s.setCameraPreset);

  return (
    <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF]/95 px-3.5 py-2 shadow-lg backdrop-blur-md">
      {/* Simulation Lifecycle */}
      <div className="flex items-center gap-1.5 border-r border-[#E2E8F0] pr-3">
        {runState === 'IDLE' && (
          <button
            type="button"
            onClick={startSimulation}
            className="flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Start
          </button>
        )}
        {runState === 'RUNNING' && (
          <button
            type="button"
            onClick={pauseSimulation}
            className="flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#D97706]"
          >
            <Pause className="h-3.5 w-3.5 fill-current" />
            Pause
          </button>
        )}
        {runState === 'PAUSED' && (
          <button
            type="button"
            onClick={resumeSimulation}
            className="flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Resume
          </button>
        )}

        <button
          type="button"
          onClick={resetSimulation}
          className="flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] px-2.5 py-1.5 text-xs font-semibold text-[#172B4D] transition hover:bg-slate-200/70"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      {/* Quick Box Generation */}
      <div className="flex items-center border-r border-[#E2E8F0] pr-3">
        <button
          type="button"
          onClick={() => generateBox()}
          className="flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          <PackagePlus className="h-3.5 w-3.5" />
          Generate Box
        </button>
      </div>

      {/* Speed Multiplier */}
      <div className="flex items-center gap-1 border-r border-[#E2E8F0] pr-3">
        <Gauge className="mr-0.5 h-3.5 w-3.5 text-[#64748B]" />
        {SPEED_OPTIONS.map((spd) => (
          <button
            key={spd}
            type="button"
            onClick={() => setSpeedMultiplier(spd)}
            className={`rounded-lg px-2 py-1 font-mono text-[11px] font-semibold transition ${
              speedMultiplier === spd
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'bg-[#F4F7FB] text-[#64748B] hover:text-[#172B4D]'
            }`}
          >
            {spd}x
          </button>
        ))}
      </div>

      {/* Quick Camera Pills */}
      <div className="flex items-center gap-1">
        <Camera className="mr-0.5 h-3.5 w-3.5 text-[#64748B]" />
        {CAMERA_PRESETS.map((cam) => (
          <button
            key={cam.id}
            type="button"
            onClick={() => setCameraPreset(cam.id)}
            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
              cameraPreset === cam.id
                ? 'bg-blue-50 text-[#2563EB] ring-1 ring-blue-200'
                : 'bg-[#F4F7FB] text-[#64748B] hover:text-[#172B4D]'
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
