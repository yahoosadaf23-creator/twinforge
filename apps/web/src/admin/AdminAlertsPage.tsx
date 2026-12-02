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
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-navy-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-white">Fault Management & Alerts</h1>
          <p className="mt-1 text-xs text-slate-400">
            Inject realistic industrial faults to test recovery, A* obstacle avoidance, and alert resolution.
          </p>
        </div>

        <button
          type="button"
          disabled={!perms.canResolveAlerts}
          onClick={clearAllFaults}
          className="inline-flex items-center gap-2 rounded-lg bg-telemetry-green px-4 py-2 text-xs font-semibold text-navy-950 transition hover:brightness-110 disabled:opacity-50"
        >
          <Wrench className="h-3.5 w-3.5" />
          Repair & Clear All Faults
        </button>
      </div>

      {/* Fault Injection Panel */}
      <div className="rounded-xl border border-navy-800 bg-navy-900 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <AlertTriangle className="h-4 w-4 text-aws-orange" />
            Fault Simulation Controls
          </h2>
          {!perms.canInjectFaults && (
            <span className="text-[11px] text-telemetry-yellow">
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
              className="rounded-xl border border-telemetry-red/30 bg-navy-950/80 p-3 text-left transition hover:border-telemetry-red hover:bg-telemetry-red/10 disabled:opacity-45"
            >
              <p className="text-xs font-semibold text-telemetry-red">{f.label}</p>
              <p className="mt-1 text-[11px] text-slate-400">{f.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Alert History Table */}
      <div className="rounded-xl border border-navy-800 bg-navy-900 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">System Alerts ({filtered.length})</h2>
          <div className="flex gap-1">
            {(['ALL', 'CRITICAL', 'WARNING', 'INFO'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`rounded px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                  severityFilter === sev
                    ? 'bg-telemetry-cyan text-navy-950'
                    : 'bg-navy-800 text-slate-300 hover:bg-navy-700'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-navy-800/80">
          {filtered.map((alert) => {
            const sevColor =
              alert.severity === 'CRITICAL'
                ? 'text-telemetry-red'
                : alert.severity === 'WARNING'
                ? 'text-telemetry-yellow'
                : 'text-telemetry-cyan';

            return (
              <div
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className={`font-mono text-[11px] font-bold ${sevColor}`}>
                      [{alert.severity}]
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">{alert.source}</span>
                    <span className="text-[11px] text-slate-500">
                      {new Date(alert.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className={alert.resolved ? 'text-slate-500 line-through' : 'text-slate-200'}>
                    {alert.message}
                  </p>
                </div>

                {alert.resolved ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-telemetry-green">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    RESOLVED
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!perms.canResolveAlerts}
                    onClick={() => resolveAlert(alert.id)}
                    className="rounded-lg border border-navy-700 bg-navy-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-telemetry-green hover:text-telemetry-green disabled:opacity-45"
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
