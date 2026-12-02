import React from 'react';
import { Cpu, PackagePlus, Power, ScanLine } from 'lucide-react';
import { useFactoryStore } from '../store/useFactoryStore';
import { getRolePermissions } from './rbac';

export const AdminMachinesPage: React.FC = () => {
  const conveyor = useFactoryStore((s) => s.conveyor);
  const scanner = useFactoryStore((s) => s.scanner);
  const loader = useFactoryStore((s) => s.loader);
  const autoSpawnEnabled = useFactoryStore((s) => s.autoSpawnEnabled);
  const spawnIntervalSec = useFactoryStore((s) => s.spawnIntervalSec);
  const userSession = useFactoryStore((s) => s.userSession);

  const toggleConveyor = useFactoryStore((s) => s.toggleConveyor);
  const setConveyorSpeed = useFactoryStore((s) => s.setConveyorSpeed);
  const toggleScanner = useFactoryStore((s) => s.toggleScanner);
  const toggleLoader = useFactoryStore((s) => s.toggleLoader);
  const toggleAutoSpawn = useFactoryStore((s) => s.toggleAutoSpawn);
  const setSpawnIntervalSec = useFactoryStore((s) => s.setSpawnIntervalSec);
  const generateBox = useFactoryStore((s) => s.generateBox);

  const canControl = getRolePermissions(userSession.role).canControlMachines;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="border-b border-[#E2E8F0] pb-4">
        <h1 className="text-xl font-bold text-[#172B4D]">Machine Management</h1>
        <p className="mt-1 text-xs text-[#64748B]">
          Control conveyor drive speed, optical RGB scanner, automated loader, and box dispenser.
          {!canControl && (
            <span className="ml-2 font-semibold text-[#D97706]">
              (Read-only in {userSession.role} role)
            </span>
          )}
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Conveyor Card */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#172B4D]">
              <Cpu className="h-4 w-4 text-[#F59E0B]" />
              {conveyor.name}
            </h2>
            <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
              {conveyor.status}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] p-3 text-center">
            <div>
              <p className="text-[11px] text-[#64748B]">Speed</p>
              <p className="font-mono text-sm font-bold text-[#172B4D]">
                {conveyor.speedMetersPerSec.toFixed(1)} m/s
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#64748B]">Motor Temp</p>
              <p className="font-mono text-sm font-bold text-[#D97706]">
                {conveyor.motorTempC.toFixed(1)} °C
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#64748B]">Processed</p>
              <p className="font-mono text-sm font-bold text-[#16A34A]">
                {conveyor.boxesProcessed}
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 flex justify-between text-xs text-[#64748B]">
                <span>Belt Speed (m/s)</span>
                <span className="font-mono font-semibold text-[#172B4D]">
                  {conveyor.speedMetersPerSec.toFixed(1)}
                </span>
              </label>
              <input
                type="range"
                min={0.5}
                max={5.0}
                step={0.1}
                disabled={!canControl}
                value={conveyor.speedMetersPerSec}
                onChange={(e) => setConveyorSpeed(Number(e.target.value))}
                className="w-full accent-[#2563EB] disabled:opacity-50"
              />
            </div>

            <button
              type="button"
              disabled={!canControl}
              onClick={toggleConveyor}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition disabled:opacity-50 ${
                conveyor.status === 'RUNNING'
                  ? 'border border-red-200 bg-red-50 text-[#DC2626] hover:bg-red-100'
                  : 'bg-[#16A34A] text-white hover:bg-emerald-700'
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              {conveyor.status === 'RUNNING' ? 'Stop Conveyor' : 'Start Conveyor'}
            </button>
          </div>
        </div>

        {/* Optical Scanner Card */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#172B4D]">
              <ScanLine className="h-4 w-4 text-[#2563EB]" />
              {scanner.name}
            </h2>
            <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
              {scanner.status}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] p-3 text-center">
            <div>
              <p className="text-[11px] text-[#64748B]">Last Colour</p>
              <p className="font-mono text-sm font-bold text-[#172B4D]">
                {scanner.lastDetectedColor ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#64748B]">Confidence</p>
              <p className="font-mono text-sm font-bold text-[#2563EB]">
                {scanner.lastConfidence !== null ? `${Math.round(scanner.lastConfidence * 100)}%` : '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#64748B]">Scanned / Reject</p>
              <p className="font-mono text-sm font-bold text-[#172B4D]">
                {scanner.totalScanned} / {scanner.totalRejected}
              </p>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-[#64748B]">
            Sensor Mode: <span className="font-mono font-semibold text-[#D97706]">{scanner.sensorMode}</span> (simulated RGB optical sensor, no physical camera).
          </p>

          <button
            type="button"
            disabled={!canControl}
            onClick={toggleScanner}
            className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition disabled:opacity-50 ${
              scanner.status === 'RUNNING'
                ? 'border border-red-200 bg-red-50 text-[#DC2626] hover:bg-red-100'
                : 'bg-[#16A34A] text-white hover:bg-emerald-700'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            {scanner.status === 'RUNNING' ? 'Stop Scanner' : 'Start Scanner'}
          </button>
        </div>

        {/* Automated Loader Card */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#172B4D]">{loader.name}</h2>
            <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
              {loader.status}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] p-3 text-center">
            <div>
              <p className="text-[11px] text-[#64748B]">Staging Queue</p>
              <p className="font-mono text-sm font-bold text-[#D97706]">
                {loader.stagingCount} boxes
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#64748B]">Total Transferred</p>
              <p className="font-mono text-sm font-bold text-[#16A34A]">
                {loader.totalLoaded}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!canControl}
            onClick={toggleLoader}
            className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition disabled:opacity-50 ${
              loader.status === 'RUNNING'
                ? 'border border-red-200 bg-red-50 text-[#DC2626] hover:bg-red-100'
                : 'bg-[#16A34A] text-white hover:bg-emerald-700'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            {loader.status === 'RUNNING' ? 'Stop Loader' : 'Start Loader'}
          </button>
        </div>

        {/* Box Generator Controls Card */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#172B4D]">
              <PackagePlus className="h-4 w-4 text-[#F59E0B]" />
              Box Generator Controls
            </h2>
            <span className="font-mono text-[11px] font-semibold text-[#64748B]">
              Auto: {autoSpawnEnabled ? 'ON' : 'OFF'}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 flex justify-between text-xs text-[#64748B]">
                <span>Spawn Interval (seconds)</span>
                <span className="font-mono font-semibold text-[#172B4D]">
                  {spawnIntervalSec.toFixed(1)}s
                </span>
              </label>
              <input
                type="range"
                min={1.0}
                max={10.0}
                step={0.5}
                disabled={!canControl}
                value={spawnIntervalSec}
                onChange={(e) => setSpawnIntervalSec(Number(e.target.value))}
                className="w-full accent-[#2563EB] disabled:opacity-50"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canControl}
                onClick={toggleAutoSpawn}
                className="rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] py-2 text-xs font-semibold text-[#172B4D] hover:bg-slate-200/70 disabled:opacity-50"
              >
                {autoSpawnEnabled ? 'Disable Auto-Spawn' : 'Enable Auto-Spawn'}
              </button>
              <button
                type="button"
                disabled={!canControl}
                onClick={() => generateBox()}
                className="rounded-xl bg-[#2563EB] py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
              >
                Spawn Box Now
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
