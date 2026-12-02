import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { useFactoryStore } from '../store/useFactoryStore';

interface AdminSectionProps {
  title: string;
  subtitle: string;
  plannedPhase: string;
}

export const AdminSectionPreview: React.FC<AdminSectionProps> = ({
  title,
  subtitle,
  plannedPhase,
}) => {
  const metrics = useFactoryStore((s) => s.metrics);
  const conveyor = useFactoryStore((s) => s.conveyor);
  const scanner = useFactoryStore((s) => s.scanner);
  const truck = useFactoryStore((s) => s.truck);
  const dataSourceMode = useFactoryStore((s) => s.dataSourceMode);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-navy-800 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-aws-orange/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-aws-orange">
            <Clock className="h-3 w-3" />
            {plannedPhase}
          </span>
          <h1 className="mt-2 text-xl font-bold text-white">{title}</h1>
          <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
        </div>

        <Link
          to="/factory"
          className="inline-flex items-center gap-2 rounded-lg bg-telemetry-cyan px-4 py-2 text-xs font-semibold text-navy-950 transition hover:brightness-110"
        >
          Open 3D Factory Simulation
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Live Phase 1 Snapshot Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-navy-800 bg-navy-900 p-4">
          <p className="text-xs text-slate-400">Boxes Generated</p>
          <p className="mt-1 font-mono text-2xl font-bold text-white">{metrics.totalGenerated}</p>
        </div>
        <div className="rounded-xl border border-navy-800 bg-navy-900 p-4">
          <p className="text-xs text-slate-400">Conveyor Status</p>
          <p className="mt-1 font-mono text-lg font-semibold text-telemetry-green">
            {conveyor.status} ({conveyor.speedMetersPerSec.toFixed(1)} m/s)
          </p>
        </div>
        <div className="rounded-xl border border-navy-800 bg-navy-900 p-4">
          <p className="text-xs text-slate-400">Scanner Readouts</p>
          <p className="mt-1 font-mono text-lg font-semibold text-telemetry-cyan">
            {scanner.totalScanned} scanned
          </p>
        </div>
        <div className="rounded-xl border border-navy-800 bg-navy-900 p-4">
          <p className="text-xs text-slate-400">AGV Truck Battery</p>
          <p className="mt-1 font-mono text-2xl font-bold text-aws-orange">
            {Math.round(truck.batteryPct)}%
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-navy-800 bg-navy-900/70 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <CheckCircle2 className="h-4 w-4 text-telemetry-green" />
          Phase 1 Active State Connected ({dataSourceMode})
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          This route scaffold is wired to the live Zustand simulation store. Full interactive charts,
          fault injection triggers, inventory tables, and role-based authentication controls for this
          section will be built in Phase 3 after Phase 1 & Phase 2 verification.
        </p>
      </div>
    </div>
  );
};
