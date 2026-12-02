import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Battery,
  Box,
  CheckCircle2,
  Clock,
  Cpu,
  Pause,
  Play,
  Truck,
} from 'lucide-react';
import { useFactoryStore } from '../store/useFactoryStore';
import { BOX_COLOR_HEX } from '../services/seededRng';
import { STORAGE_ZONE_CONFIG } from '../store/factoryLayout';
import { getRolePermissions } from '../admin/rbac';

const STATUS_BADGE: Record<string, string> = {
  RUNNING: 'bg-telemetry-green/15 text-telemetry-green border-telemetry-green/40',
  IDLE: 'bg-telemetry-cyan/15 text-telemetry-cyan border-telemetry-cyan/40',
  STOPPED: 'bg-slate-700/40 text-slate-300 border-slate-600',
  PAUSED: 'bg-telemetry-yellow/15 text-telemetry-yellow border-telemetry-yellow/40',
  FAULT: 'bg-telemetry-red/15 text-telemetry-red border-telemetry-red/40',
  LOW_BATTERY_STOP: 'bg-telemetry-red/15 text-telemetry-red border-telemetry-red/40',
};

export const AdminDashboardPage: React.FC = () => {
  const runState = useFactoryStore((s) => s.runState);
  const metrics = useFactoryStore((s) => s.metrics);
  const conveyor = useFactoryStore((s) => s.conveyor);
  const scanner = useFactoryStore((s) => s.scanner);
  const loader = useFactoryStore((s) => s.loader);
  const truck = useFactoryStore((s) => s.truck);
  const zones = useFactoryStore((s) => s.zones);
  const alerts = useFactoryStore((s) => s.alerts);
  const userSession = useFactoryStore((s) => s.userSession);

  const startSimulation = useFactoryStore((s) => s.startSimulation);
  const pauseSimulation = useFactoryStore((s) => s.pauseSimulation);
  const resumeSimulation = useFactoryStore((s) => s.resumeSimulation);

  const perms = getRolePermissions(userSession.role);
  const activeAlerts = alerts.filter((a) => !a.resolved && a.severity !== 'INFO');

  const kpis = [
    { label: 'Total Boxes Generated', value: metrics.totalGenerated, icon: Box, accent: 'text-aws-orange' },
    { label: 'Total Boxes Sorted', value: metrics.totalSorted, icon: CheckCircle2, accent: 'text-telemetry-cyan' },
    { label: 'Boxes In Transit', value: metrics.inTransitCount, icon: Activity, accent: 'text-telemetry-yellow' },
    { label: 'Sorting Accuracy', value: `${metrics.sortingAccuracyPct.toFixed(1)}%`, icon: CheckCircle2, accent: 'text-telemetry-green' },
    {
      label: 'Avg Delivery Time',
      value: metrics.averageDeliveryTimeSec > 0 ? `${metrics.averageDeliveryTimeSec.toFixed(1)}s` : '—',
      icon: Clock,
      accent: 'text-slate-100',
    },
    { label: 'Truck Battery', value: `${Math.round(truck.batteryPct)}%`, icon: Battery, accent: 'text-telemetry-green' },
  ];

  const machines = [
    { name: conveyor.name, status: conveyor.status, detail: `${conveyor.speedMetersPerSec.toFixed(1)} m/s · ${conveyor.motorTempC.toFixed(1)} °C` },
    { name: scanner.name, status: scanner.status, detail: `${scanner.totalScanned} scanned · ${scanner.sensorMode}` },
    { name: loader.name, status: loader.status, detail: `Queue: ${loader.stagingCount} · Loaded: ${loader.totalLoaded}` },
    { name: truck.name, status: truck.status, detail: `${truck.mode} · Carrying ${truck.carriedBoxIds.length}/${truck.loadCapacity}` },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-navy-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-white">Operations Dashboard</h1>
          <p className="mt-1 text-xs text-slate-400">
            Real-time overview of TwinForge sorting line, autonomous truck, and colour-wise storage.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {perms.canControlMachines && (
            <button
              type="button"
              onClick={
                runState === 'IDLE'
                  ? startSimulation
                  : runState === 'RUNNING'
                  ? pauseSimulation
                  : resumeSimulation
              }
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-navy-950 transition hover:brightness-110 ${
                runState === 'RUNNING' ? 'bg-telemetry-yellow' : 'bg-telemetry-green'
              }`}
            >
              {runState === 'RUNNING' ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {runState === 'IDLE' ? 'Start Sim' : runState === 'RUNNING' ? 'Pause Sim' : 'Resume Sim'}
            </button>
          )}
          <Link
            to="/factory"
            className="inline-flex items-center gap-1.5 rounded-lg bg-telemetry-cyan px-3.5 py-2 text-xs font-semibold text-navy-950 transition hover:brightness-110"
          >
            3D Factory
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-xl border border-navy-800 bg-navy-900 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">{kpi.label}</span>
                <Icon className={`h-4 w-4 ${kpi.accent}`} />
              </div>
              <p className={`mt-2 font-mono text-2xl font-bold ${kpi.accent}`}>{kpi.value}</p>
            </div>
          );
        })}
      </div>

      {/* Colour-wise Inventory + Machine Status */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-navy-800 bg-navy-900 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Colour-Wise Inventory</h2>
            <Link to="/admin/inventory" className="text-xs text-telemetry-cyan hover:underline">
              View ledger →
            </Link>
          </div>
          <div className="space-y-3">
            {STORAGE_ZONE_CONFIG.map((cfg) => {
              const zone = zones[cfg.id];
              const pct = Math.round((zone.boxCount / zone.capacity) * 100);
              return (
                <div key={cfg.id}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-slate-200">
                      <span
                        className="h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: BOX_COLOR_HEX[cfg.color] }}
                      />
                      {zone.name}
                    </span>
                    <span className="font-mono text-slate-300">
                      {zone.boxCount} / {zone.capacity} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-navy-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: BOX_COLOR_HEX[cfg.color],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-navy-800 bg-navy-900 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Cpu className="h-4 w-4 text-aws-orange" />
              Active Machine Status
            </h2>
            <Link to="/admin/machines" className="text-xs text-telemetry-cyan hover:underline">
              Manage →
            </Link>
          </div>
          <div className="space-y-2.5">
            {machines.map((m) => (
              <div
                key={m.name}
                className="flex items-center justify-between rounded-lg border border-navy-800 bg-navy-950/60 px-3 py-2.5"
              >
                <div>
                  <p className="text-xs font-semibold text-white">{m.name}</p>
                  <p className="font-mono text-[11px] text-slate-400">{m.detail}</p>
                </div>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    STATUS_BADGE[m.status] ?? 'border-slate-600 bg-navy-800 text-slate-300'
                  }`}
                >
                  {m.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Active Alerts Strip */}
      <div className="rounded-xl border border-navy-800 bg-navy-900 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <AlertTriangle className="h-4 w-4 text-telemetry-yellow" />
            Active Warnings & Faults ({activeAlerts.length})
          </h2>
          <Link to="/admin/alerts" className="text-xs text-telemetry-cyan hover:underline">
            Open Fault Center →
          </Link>
        </div>
        {activeAlerts.length === 0 ? (
          <p className="text-xs text-slate-400">No unresolved warnings or critical faults.</p>
        ) : (
          <div className="space-y-2">
            {activeAlerts.slice(0, 4).map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-lg border border-navy-800 bg-navy-950/70 px-3 py-2 text-xs"
              >
                <span className="text-slate-200">
                  <strong className="font-mono text-telemetry-yellow">[{a.severity}]</strong>{' '}
                  {a.message}
                </span>
                <span className="font-mono text-[11px] text-slate-400">{a.source}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 text-[11px] text-slate-500">
        <Truck className="h-3.5 w-3.5" />
        <span>Total Delivered: {metrics.totalDelivered} · Energy Consumed: {metrics.energyConsumedKwh.toFixed(3)} kWh</span>
      </div>
    </div>
  );
};
