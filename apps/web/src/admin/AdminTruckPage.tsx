import React from 'react';
import { Battery, Navigation, Play, Square, Truck } from 'lucide-react';
import type { ZoneId } from '@twinforge/shared-types';
import { useFactoryStore } from '../store/useFactoryStore';
import { STORAGE_ZONE_CONFIG, CHARGING_STATION_POS, TRUCK_DOCK_POS } from '../store/factoryLayout';
import { BOX_COLOR_HEX } from '../services/seededRng';
import { getRolePermissions } from './rbac';

const DESTINATIONS: Array<{ id: ZoneId | 'LOADING_DOCK' | 'CHARGING_STATION'; label: string }> = [
  { id: 'LOADING_DOCK', label: 'Loading Dock' },
  { id: 'RED_ZONE', label: 'Red Zone' },
  { id: 'BLUE_ZONE', label: 'Blue Zone' },
  { id: 'GREEN_ZONE', label: 'Green Zone' },
  { id: 'YELLOW_ZONE', label: 'Yellow Zone' },
  { id: 'CHARGING_STATION', label: 'Charging Bay' },
];

export const AdminTruckPage: React.FC = () => {
  const truck = useFactoryStore((s) => s.truck);
  const obstacles = useFactoryStore((s) => s.obstacles);
  const userSession = useFactoryStore((s) => s.userSession);

  const setTruckMode = useFactoryStore((s) => s.setTruckMode);
  const setTruckCapacity = useFactoryStore((s) => s.setTruckCapacity);
  const setChargingThreshold = useFactoryStore((s) => s.setChargingThreshold);
  const dispatchTruckPreview = useFactoryStore((s) => s.dispatchTruckPreview);
  const manualLoadTruck = useFactoryStore((s) => s.manualLoadTruck);
  const manualUnloadTruck = useFactoryStore((s) => s.manualUnloadTruck);
  const stopTruck = useFactoryStore((s) => s.stopTruck);
  const resumeTruck = useFactoryStore((s) => s.resumeTruck);

  const canControl = getRolePermissions(userSession.role).canControlTruck;

  // Map world coordinates [-22..22, -16..16] into SVG [0..440, 0..320]
  const toSvg = (x: number, z: number) => ({
    sx: (x + 22) * 10,
    sy: (z + 16) * 10,
  });

  const truckSvg = toSvg(truck.position.x, truck.position.z);
  const routeSvgPoints = [
    `${truckSvg.sx},${truckSvg.sy}`,
    ...truck.activeRoute.map((wp) => {
      const p = toSvg(wp.x, wp.z);
      return `${p.sx},${p.sy}`;
    }),
  ].join(' ');

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="border-b border-navy-800 pb-4">
        <h1 className="text-xl font-bold text-white">Autonomous Truck Management</h1>
        <p className="mt-1 text-xs text-slate-400">
          Configure operating mode, load capacity, charging threshold, and inspect live A* navigation.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Controls & Telemetry */}
        <div className="space-y-4 rounded-xl border border-navy-800 bg-navy-900 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Truck className="h-4 w-4 text-aws-orange" />
              {truck.name}
            </h2>
            <span className="rounded-full bg-navy-800 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-telemetry-cyan">
              {truck.status}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-lg bg-navy-950/70 p-3 text-center">
            <div>
              <p className="text-[11px] text-slate-400">Battery</p>
              <p className="flex items-center justify-center gap-1 font-mono text-sm font-bold text-telemetry-green">
                <Battery className="h-3.5 w-3.5" />
                {truck.batteryPct.toFixed(1)}%
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Payload</p>
              <p className="font-mono text-sm font-bold text-white">
                {truck.carriedBoxIds.length} / {truck.loadCapacity}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Distance</p>
              <p className="font-mono text-sm font-bold text-telemetry-cyan">
                {truck.totalDistanceMeters.toFixed(1)} m
              </p>
            </div>
          </div>

          {/* Start/Stop & Mode */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!canControl}
              onClick={truck.status === 'PAUSED' || truck.status === 'FAULT' ? resumeTruck : stopTruck}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-navy-800 py-2 text-xs font-semibold text-white ring-1 ring-navy-700 hover:bg-navy-700 disabled:opacity-50"
            >
              {truck.status === 'PAUSED' || truck.status === 'FAULT' ? (
                <>
                  <Play className="h-3.5 w-3.5 text-telemetry-green" /> Resume Truck
                </>
              ) : (
                <>
                  <Square className="h-3.5 w-3.5 text-telemetry-red" /> Stop Truck
                </>
              )}
            </button>
            <button
              type="button"
              disabled={!canControl}
              onClick={() => setTruckMode(truck.mode === 'AUTO' ? 'MANUAL' : 'AUTO')}
              className="rounded-lg bg-aws-orange/15 py-2 text-xs font-semibold text-aws-orange ring-1 ring-aws-orange/40 hover:bg-aws-orange/25 disabled:opacity-50"
            >
              Mode: {truck.mode} (Switch)
            </button>
          </div>

          {/* Capacity & Charging Threshold */}
          <div className="space-y-3 border-t border-navy-800 pt-3">
            <div>
              <label className="mb-1 flex justify-between text-xs text-slate-400">
                <span>Max Load Capacity</span>
                <span className="font-mono text-white">{truck.loadCapacity} boxes</span>
              </label>
              <input
                type="range"
                min={1}
                max={6}
                step={1}
                disabled={!canControl}
                value={truck.loadCapacity}
                onChange={(e) => setTruckCapacity(Number(e.target.value))}
                className="w-full accent-aws-orange disabled:opacity-50"
              />
            </div>

            <div>
              <label className="mb-1 flex justify-between text-xs text-slate-400">
                <span>Auto-Charging Threshold</span>
                <span className="font-mono text-white">{truck.chargingThresholdPct}%</span>
              </label>
              <input
                type="range"
                min={10}
                max={60}
                step={5}
                disabled={!canControl}
                value={truck.chargingThresholdPct}
                onChange={(e) => setChargingThreshold(Number(e.target.value))}
                className="w-full accent-telemetry-cyan disabled:opacity-50"
              />
            </div>
          </div>

          {/* Manual Destination Dispatch */}
          <div className="border-t border-navy-800 pt-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Navigation className="h-3.5 w-3.5 text-telemetry-cyan" />
              Dispatch Destination (A* Route)
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {DESTINATIONS.map((dest) => (
                <button
                  key={dest.id}
                  type="button"
                  disabled={!canControl}
                  onClick={() => dispatchTruckPreview(dest.id)}
                  className="rounded-lg border border-navy-700 bg-navy-800 px-2 py-1.5 text-[11px] font-medium text-slate-200 hover:border-telemetry-cyan disabled:opacity-50"
                >
                  {dest.label}
                </button>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canControl}
                onClick={manualLoadTruck}
                className="rounded-lg bg-navy-800 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-navy-700 hover:bg-navy-700 disabled:opacity-50"
              >
                Load Waiting Boxes
              </button>
              <button
                type="button"
                disabled={!canControl}
                onClick={manualUnloadTruck}
                className="rounded-lg bg-navy-800 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-navy-700 hover:bg-navy-700 disabled:opacity-50"
              >
                Unload at Zone
              </button>
            </div>
          </div>
        </div>

        {/* 2D Live A* Route Map */}
        <div className="rounded-xl border border-navy-800 bg-navy-900 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Live A* Warehouse Route Map</h2>
            <span className="font-mono text-[11px] text-slate-400">
              Dest: {truck.currentDestination ?? 'NONE'}
            </span>
          </div>

          <svg viewBox="0 0 440 320" className="w-full rounded-lg border border-navy-800 bg-[#070f1e]">
            {/* Conveyor footprint */}
            <rect x="85" y="58" width="195" height="24" rx="3" fill="#1e293b" stroke="#475569" />
            <text x="182" y="74" textAnchor="middle" fill="#94a3b8" fontSize="9">
              CONVEYOR LINE
            </text>

            {/* Dock */}
            <circle
              cx={toSvg(TRUCK_DOCK_POS.x, TRUCK_DOCK_POS.z).sx}
              cy={toSvg(TRUCK_DOCK_POS.x, TRUCK_DOCK_POS.z).sy}
              r="7"
              fill="#eab308"
            />

            {/* Charger */}
            <rect
              x={toSvg(CHARGING_STATION_POS.x, CHARGING_STATION_POS.z).sx - 10}
              y={toSvg(CHARGING_STATION_POS.x, CHARGING_STATION_POS.z).sy - 10}
              width="20"
              height="20"
              rx="4"
              fill="#06b6d4"
              opacity="0.4"
              stroke="#06b6d4"
            />

            {/* Storage Zones */}
            {STORAGE_ZONE_CONFIG.map((z) => {
              const p = toSvg(z.position.x, z.position.z);
              return (
                <g key={z.id}>
                  <rect
                    x={p.sx - 18}
                    y={p.sy - 18}
                    width="36"
                    height="36"
                    rx="4"
                    fill={BOX_COLOR_HEX[z.color]}
                    opacity="0.22"
                    stroke={BOX_COLOR_HEX[z.color]}
                  />
                  <text x={p.sx} y={p.sy + 3} textAnchor="middle" fill="#f8fafc" fontSize="8">
                    {z.color}
                  </text>
                </g>
              );
            })}

            {/* Active Obstacles */}
            {obstacles
              .filter((o) => o.active)
              .map((o) => {
                const p = toSvg(o.position.x, o.position.z);
                return (
                  <rect
                    key={o.id}
                    x={p.sx - 8}
                    y={p.sy - 8}
                    width="16"
                    height="16"
                    fill="#ef4444"
                    stroke="#fde047"
                  />
                );
              })}

            {/* Active A* Route */}
            {truck.activeRoute.length > 0 && (
              <polyline
                points={routeSvgPoints}
                fill="none"
                stroke="#ff9900"
                strokeWidth="2.5"
                strokeDasharray="5,4"
              />
            )}

            {/* Truck Marker */}
            <circle cx={truckSvg.sx} cy={truckSvg.sy} r="8" fill="#ff9900" stroke="#ffffff" strokeWidth="2" />
          </svg>

          <div className="mt-3 text-xs text-slate-400">
            <span className="font-semibold text-slate-200">Active Waypoints:</span>{' '}
            {truck.activeRoute.length === 0
              ? 'Idle / Stationary'
              : truck.activeRoute
                  .map((w) => `(${w.x.toFixed(1)}, ${w.z.toFixed(1)})`)
                  .join(' → ')}
          </div>
        </div>
      </div>
    </div>
  );
};
