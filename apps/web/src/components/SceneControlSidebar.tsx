import React, { useState } from 'react';
import {
  AlertOctagon,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Eye,
  Lightbulb,
  Navigation,
  PackagePlus,
  Power,
  ScanLine,
  SlidersHorizontal,
  Truck,
} from 'lucide-react';
import type { CameraPreset, ZoneId } from '@twinforge/shared-types';
import { useFactoryStore } from '../store/useFactoryStore';

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'isometric', label: 'Isometric' },
  { id: 'top', label: 'Top View' },
  { id: 'orbit', label: 'Free Orbit' },
  { id: 'follow-truck', label: 'Follow Truck' },
];

interface SectionProps {
  title: string;
  icon: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

const ExpandableSection: React.FC<SectionProps> = ({
  title,
  icon,
  defaultOpen = true,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-[#E2E8F0] last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-[#172B4D] transition hover:bg-[#F4F7FB]"
      >
        <span className="flex items-center gap-2">
          {icon}
          {title}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#64748B] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && <div className="space-y-2.5 px-3.5 pb-3.5">{children}</div>}
    </div>
  );
};

export const SceneControlSidebar: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);

  const autoSpawnEnabled = useFactoryStore((s) => s.autoSpawnEnabled);
  const spawnIntervalSec = useFactoryStore((s) => s.spawnIntervalSec);
  const conveyor = useFactoryStore((s) => s.conveyor);
  const scanner = useFactoryStore((s) => s.scanner);
  const loader = useFactoryStore((s) => s.loader);
  const truck = useFactoryStore((s) => s.truck);
  const obstacles = useFactoryStore((s) => s.obstacles);
  const cameraPreset = useFactoryStore((s) => s.cameraPreset);

  const generateBox = useFactoryStore((s) => s.generateBox);
  const toggleAutoSpawn = useFactoryStore((s) => s.toggleAutoSpawn);
  const setSpawnIntervalSec = useFactoryStore((s) => s.setSpawnIntervalSec);
  const toggleConveyor = useFactoryStore((s) => s.toggleConveyor);
  const setConveyorSpeed = useFactoryStore((s) => s.setConveyorSpeed);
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

  if (collapsed) {
    return (
      <aside className="flex shrink-0 flex-col items-center rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] py-3 px-1.5 shadow-sm">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F4F7FB] hover:text-[#172B4D]"
          title="Expand Scene Controls"
          aria-label="Expand Scene Controls"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <div className="mt-4 flex flex-col items-center gap-3 text-[#64748B]">
          <PackagePlus className="h-4 w-4 text-[#F59E0B]" />
          <Cpu className="h-4 w-4 text-[#2563EB]" />
          <Truck className="h-4 w-4 text-[#2563EB]" />
          <Camera className="h-4 w-4" />
        </div>
      </aside>
    );
  }

  return (
    <aside className="flex w-64 shrink-0 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-sm">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] px-3.5 py-2.5">
        <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#172B4D]">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#2563EB]" />
          Scene Controls
        </span>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          className="rounded-lg p-1 text-[#64748B] hover:bg-[#F4F7FB] hover:text-[#172B4D]"
          title="Collapse Scene Controls"
          aria-label="Collapse Scene Controls"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <ExpandableSection
          title="Box Generation"
          icon={<PackagePlus className="h-3.5 w-3.5 text-[#F59E0B]" />}
        >
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => generateBox()}
              className="rounded-lg bg-[#F59E0B] px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#D97706]"
            >
              Spawn Box
            </button>
            <button
              type="button"
              onClick={toggleAutoSpawn}
              className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                autoSpawnEnabled
                  ? 'border-blue-200 bg-blue-50 text-[#2563EB]'
                  : 'border-[#E2E8F0] bg-[#F4F7FB] text-[#64748B]'
              }`}
            >
              Auto: {autoSpawnEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <div>
            <label className="mb-1 flex justify-between text-[11px] text-[#64748B]">
              <span>Spawn Interval</span>
              <span className="font-mono font-semibold text-[#172B4D]">
                {spawnIntervalSec.toFixed(1)}s
              </span>
            </label>
            <input
              type="range"
              min={1.0}
              max={10.0}
              step={0.5}
              value={spawnIntervalSec}
              onChange={(e) => setSpawnIntervalSec(Number(e.target.value))}
              className="w-full accent-[#2563EB]"
            />
          </div>
        </ExpandableSection>

        <ExpandableSection
          title="Machine Controls"
          icon={<Cpu className="h-3.5 w-3.5 text-[#2563EB]" />}
        >
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={toggleConveyor}
              className={`flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                conveyor.status === 'RUNNING'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-red-200 bg-red-50 text-red-600'
              }`}
            >
              <Power className="h-3 w-3" />
              Belt
            </button>
            <button
              type="button"
              onClick={toggleScanner}
              className={`flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                scanner.status === 'RUNNING'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-red-200 bg-red-50 text-red-600'
              }`}
            >
              <ScanLine className="h-3 w-3" />
              Scan
            </button>
            <button
              type="button"
              onClick={toggleLoader}
              className={`flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                loader.status === 'RUNNING'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-red-200 bg-red-50 text-red-600'
              }`}
            >
              <Power className="h-3 w-3" />
              Load
            </button>
          </div>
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
        </ExpandableSection>

        <ExpandableSection
          title="Truck Controls"
          icon={<Truck className="h-3.5 w-3.5 text-[#2563EB]" />}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTruckMode(truck.mode === 'AUTO' ? 'MANUAL' : 'AUTO')}
              className={`flex-1 rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                truck.mode === 'AUTO'
                  ? 'border-blue-200 bg-blue-50 text-[#2563EB]'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              Mode: {truck.mode}
            </button>
            <button
              type="button"
              onClick={toggleTruckHeadlights}
              className={`rounded-lg border p-1.5 transition ${
                truck.headlightsOn
                  ? 'border-amber-200 bg-amber-50 text-[#F59E0B]'
                  : 'border-[#E2E8F0] bg-[#F4F7FB] text-[#64748B]'
              }`}
              title="Toggle Truck Headlights"
            >
              <Lightbulb className="h-3.5 w-3.5" />
            </button>
          </div>

          {spineObstacle && (
            <button
              type="button"
              onClick={() => toggleObstacle(spineObstacle.id)}
              className={`flex w-full items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                spineObstacle.active
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-[#E2E8F0] bg-[#F4F7FB] text-[#172B4D] hover:bg-slate-100'
              }`}
            >
              <AlertOctagon className="h-3.5 w-3.5 text-[#F59E0B]" />
              {spineObstacle.active ? 'Clear Aisle' : 'Block Aisle'}
            </button>
          )}

          {truck.mode === 'MANUAL' && (
            <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] p-2">
              <div className="flex items-center gap-1">
                <Navigation className="h-3 w-3 text-[#2563EB]" />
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
                  className="w-full rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] text-[#172B4D] focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="" disabled>
                    Send Truck To...
                  </option>
                  <option value="LOADING_DOCK">Loading Dock</option>
                  <option value="RED_ZONE">Red Zone</option>
                  <option value="BLUE_ZONE">Blue Zone</option>
                  <option value="GREEN_ZONE">Green Zone</option>
                  <option value="YELLOW_ZONE">Yellow Zone</option>
                  <option value="CHARGING_STATION">Charging Bay</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={manualLoadTruck}
                  className="rounded-md border border-[#E2E8F0] bg-white py-1 text-[11px] font-semibold text-[#172B4D] hover:bg-slate-50"
                >
                  Load
                </button>
                <button
                  type="button"
                  onClick={manualUnloadTruck}
                  className="rounded-md border border-[#E2E8F0] bg-white py-1 text-[11px] font-semibold text-[#172B4D] hover:bg-slate-50"
                >
                  Unload
                </button>
              </div>
            </div>
          )}
        </ExpandableSection>

        <ExpandableSection
          title="Camera Views"
          icon={<Camera className="h-3.5 w-3.5 text-[#64748B]" />}
        >
          <div className="grid grid-cols-2 gap-1.5">
            {CAMERA_PRESETS.map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => setCameraPreset(cam.id)}
                className={`flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                  cameraPreset === cam.id
                    ? 'border-blue-200 bg-blue-50 text-[#2563EB]'
                    : 'border-[#E2E8F0] bg-[#F4F7FB] text-[#64748B] hover:text-[#172B4D]'
                }`}
              >
                {cam.id === 'follow-truck' && <Eye className="h-3 w-3" />}
                {cam.label}
              </button>
            ))}
          </div>
        </ExpandableSection>
      </div>
    </aside>
  );
};
