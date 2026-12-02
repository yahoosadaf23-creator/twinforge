import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Wrench } from 'lucide-react';
import type { AlertSeverity, FaultType } from '@twinforge/shared-types';
import { useFactoryStore } from '../store/useFactoryStore';
import { getRolePermissions } from './rbac';

const FAULT_TRIGGERS: Array<{ type: FaultType; label: string; desc: string }> = [
  { type: 'CONVEYOR_JAM', label: 'Simulate Conveyor Jam', desc: 'Halts conveyor belt & spikes motor temp' },
  { type: 'SCANNER_FAILURE', label: 'Simulate Scanner Failure', desc: 'Disables optical RGB sensor gantry' },
  { type: 'TRUCK_FAILURE', label: 'Simulate Truck Failure', desc: 'Halts AGV traction drive mid-run' },
  { type: 'LOW_BATTERY', label: 'Simulate Low Battery', desc: 'Drops truck battery to 16% to trigger charge' },
  { type: 'BLOCKED_PATH', label: 'Simulate Blocked Path', desc: 'Places aisle obstacles to force A* reroute' },
];

export const AdminAlertsPage: React.FC = () => {
  const alerts = useFactoryStore((s) => s.alerts);
  const userSession = useFactoryStore((s) => s.userSession);
  const injectFault = useFactoryStore((s) => s.injectFault);
  const clearAllFaults = useFactoryStore((s) => s.clearAllFaults);
  const resolveAlert = useFactoryStore((s) => s.resolveAlert);

  const [severityFilter, setSeverityFilter] = useState<AlertSeverity | 'ALL'>('ALL');
  const perms = getRolePermissions(userSession.role);

  const filtered =
    severityFilter === 'ALL' ? alerts : alerts.filter((a) => a.severity === severityFilter);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Fault Management & Alerts</h1>
          <p className="mt-1 text-xs text-[#64748B]">
            Inject realistic industrial faults to test recovery, A* obstacle avoidance, and alert resolution.
          </p>
        </div>

        <button
          type="button"
          disabled={!perms.canResolveAlerts}
          onClick={clearAllFaults}
          className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
        >
          <Wrench className="h-3.5 w-3.5" />
          Repair & Clear All Faults
        </button>
      </div>

      {/* Fault Injection Panel */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#172B4D]">
            <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
            Fault Simulation Controls
          </h2>
          {!perms.canInjectFaults && (
            <span className="text-[11px] font-semibold text-[#D97706]">
              Admin role required to inject faults
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {FAULT_TRIGGERS.map((f) => (
            <button
              key={f.type}
              type="button"
              disabled={!perms.canInjectFaults}
              onClick={() => injectFault(f.type)}
              className="rounded-xl border border-red-200 bg-red-50/60 p-3 text-left transition hover:border-red-300 hover:bg-red-50 disabled:opacity-45"
            >
              <p className="text-xs font-bold text-[#DC2626]">{f.label}</p>
              <p className="mt-1 text-[11px] text-[#64748B]">{f.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Alert History Table */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#172B4D]">System Alerts ({filtered.length})</h2>
          <div className="flex gap-1">
            {(['ALL', 'CRITICAL', 'WARNING', 'INFO'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  severityFilter === sev
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#F4F7FB] text-[#64748B] hover:text-[#172B4D]'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-96 divide-y divide-[#E2E8F0] overflow-y-auto">
          {filtered.map((alert) => {
            const sevColor =
              alert.severity === 'CRITICAL'
                ? 'text-[#DC2626]'
                : alert.severity === 'WARNING'
                ? 'text-[#D97706]'
                : 'text-[#2563EB]';

            return (
              <div
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className={`font-mono text-[11px] font-bold ${sevColor}`}>
                      [{alert.severity}]
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#64748B]">
                      {alert.source}
                    </span>
                    <span className="text-[11px] text-[#64748B]">
                      {new Date(alert.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className={alert.resolved ? 'text-[#64748B] line-through' : 'text-[#172B4D]'}>
                    {alert.message}
                  </p>
                </div>

                {alert.resolved ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#16A34A]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    RESOLVED
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!perms.canResolveAlerts}
                    onClick={() => resolveAlert(alert.id)}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-3 py-1 text-[11px] font-semibold text-[#172B4D] hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-45"
                  >
                    Resolve
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
