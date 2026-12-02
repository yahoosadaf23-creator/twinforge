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
  RUNNING: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  IDLE: 'bg-blue-50 text-[#2563EB] border-blue-200',
  STOPPED: 'bg-slate-100 text-[#64748B] border-[#E2E8F0]',
  PAUSED: 'bg-amber-50 text-amber-700 border-amber-200',
  FAULT: 'bg-red-50 text-[#DC2626] border-red-200',
  LOW_BATTERY_STOP: 'bg-red-50 text-[#DC2626] border-red-200',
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
    { label: 'Total Boxes Generated', value: metrics.totalGenerated, icon: Box, accent: 'text-[#F59E0B]', bg: 'bg-amber-50' },
    { label: 'Total Boxes Sorted', value: metrics.totalSorted, icon: CheckCircle2, accent: 'text-[#2563EB]', bg: 'bg-blue-50' },
    { label: 'Boxes In Transit', value: metrics.inTransitCount, icon: Activity, accent: 'text-[#F59E0B]', bg: 'bg-amber-50' },
    { label: 'Sorting Accuracy', value: `${metrics.sortingAccuracyPct.toFixed(1)}%`, icon: CheckCircle2, accent: 'text-[#16A34A]', bg: 'bg-emerald-50' },
    {
      label: 'Avg Delivery Time',
      value: metrics.averageDeliveryTimeSec > 0 ? `${metrics.averageDeliveryTimeSec.toFixed(1)}s` : '—',
      icon: Clock,
      accent: 'text-[#172B4D]',
      bg: 'bg-slate-100',
    },
    { label: 'Truck Battery', value: `${Math.round(truck.batteryPct)}%`, icon: Battery, accent: 'text-[#16A34A]', bg: 'bg-emerald-50' },
  ];

  const machines = [
    { name: conveyor.name, status: conveyor.status, detail: `${conveyor.speedMetersPerSec.toFixed(1)} m/s · ${conveyor.motorTempC.toFixed(1)} °C` },
    { name: scanner.name, status: scanner.status, detail: `${scanner.totalScanned} scanned · ${scanner.sensorMode}` },
    { name: loader.name, status: loader.status, detail: `Queue: ${loader.stagingCount} · Loaded: ${loader.totalLoaded}` },
    { name: truck.name, status: truck.status, detail: `${truck.mode} · Carrying ${truck.carriedBoxIds.length}/${truck.loadCapacity}` },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Operations Dashboard</h1>
          <p className="mt-1 text-xs text-[#64748B]">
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
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition ${
                runState === 'RUNNING' ? 'bg-[#F59E0B] hover:bg-[#D97706]' : 'bg-[#16A34A] hover:bg-emerald-700'
              }`}
            >
              {runState === 'RUNNING' ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {runState === 'IDLE' ? 'Start Sim' : runState === 'RUNNING' ? 'Pause Sim' : 'Resume Sim'}
            </button>
          )}
          <Link
            to="/factory"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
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
            <div key={kpi.label} className="flex items-center justify-between rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-sm">
              <div>
                <span className="text-xs font-medium text-[#64748B]">{kpi.label}</span>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#172B4D]">{kpi.value}</p>
              </div>
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${kpi.bg}`}>
                <Icon className={`h-5 w-5 ${kpi.accent}`} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Colour-wise Inventory + Machine Status */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#172B4D]">Colour-Wise Inventory</h2>
            <Link to="/admin/inventory" className="text-xs font-semibold text-[#2563EB] hover:underline">
              View ledger →
            </Link>
          </div>
          <div className="space-y-3.5">
            {STORAGE_ZONE_CONFIG.map((cfg) => {
              const zone = zones[cfg.id];
              const pct = Math.round((zone.boxCount / zone.capacity) * 100);
              return (
                <div key={cfg.id}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-semibold text-[#172B4D]">
                      <span
                        className="h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: BOX_COLOR_HEX[cfg.color] }}
                      />
                      {zone.name}
                    </span>
                    <span className="font-mono text-[#64748B]">
                      {zone.boxCount} / {zone.capacity} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-[#F4F7FB]">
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

        <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#172B4D]">
              <Cpu className="h-4 w-4 text-[#2563EB]" />
              Active Machine Status
            </h2>
            <Link to="/admin/machines" className="text-xs font-semibold text-[#2563EB] hover:underline">
              Manage →
            </Link>
          </div>
          <div className="space-y-2.5">
            {machines.map((m) => (
              <div
                key={m.name}
                className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] px-3.5 py-2.5"
              >
                <div>
                  <p className="text-xs font-bold text-[#172B4D]">{m.name}</p>
                  <p className="font-mono text-[11px] text-[#64748B]">{m.detail}</p>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                    STATUS_BADGE[m.status] ?? 'border-[#E2E8F0] bg-white text-[#64748B]'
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
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#172B4D]">
            <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
            Active Warnings & Faults ({activeAlerts.length})
          </h2>
          <Link to="/admin/alerts" className="text-xs font-semibold text-[#2563EB] hover:underline">
            Open Fault Center →
          </Link>
        </div>
        {activeAlerts.length === 0 ? (
          <p className="text-xs text-[#64748B]">No unresolved warnings or critical faults.</p>
        ) : (
          <div className="space-y-2">
            {activeAlerts.slice(0, 4).map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] px-3.5 py-2.5 text-xs"
              >
                <span className="text-[#172B4D]">
                  <strong className="font-mono text-[#D97706]">[{a.severity}]</strong>{' '}
                  {a.message}
                </span>
                <span className="font-mono text-[11px] text-[#64748B]">{a.source}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 text-xs text-[#64748B]">
        <Truck className="h-3.5 w-3.5 text-[#2563EB]" />
        <span>Total Delivered: {metrics.totalDelivered} · Energy Consumed: {metrics.energyConsumedKwh.toFixed(3)} kWh</span>
      </div>
    </div>
  );
};
