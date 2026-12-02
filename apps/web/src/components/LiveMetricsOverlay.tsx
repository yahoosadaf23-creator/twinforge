import React from 'react';
import { Battery, Box, CheckCircle2, Clock, PackageCheck, XCircle } from 'lucide-react';
import { useFactoryStore } from '../store/useFactoryStore';

export const LiveMetricsOverlay: React.FC = () => {
  const metrics = useFactoryStore((s) => s.metrics);
  const loader = useFactoryStore((s) => s.loader);
  const truck = useFactoryStore((s) => s.truck);

  return (
    <div className="pointer-events-none flex flex-wrap gap-2">
      <div className="flex items-center gap-2 rounded-lg border border-navy-700/90 bg-navy-900/90 px-3 py-1.5 backdrop-blur">
        <Box className="h-3.5 w-3.5 text-aws-orange" />
        <span className="text-[11px] text-slate-400">Generated</span>
        <span className="font-mono text-xs font-bold text-white">{metrics.totalGenerated}</span>
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-navy-700/90 bg-navy-900/90 px-3 py-1.5 backdrop-blur">
        <CheckCircle2 className="h-3.5 w-3.5 text-telemetry-cyan" />
        <span className="text-[11px] text-slate-400">Sorted</span>
        <span className="font-mono text-xs font-bold text-white">{metrics.totalSorted}</span>
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-navy-700/90 bg-navy-900/90 px-3 py-1.5 backdrop-blur">
        <PackageCheck className="h-3.5 w-3.5 text-telemetry-green" />
        <span className="text-[11px] text-slate-400">Delivered</span>
        <span className="font-mono text-xs font-bold text-telemetry-green">{metrics.totalDelivered}</span>
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-navy-700/90 bg-navy-900/90 px-3 py-1.5 backdrop-blur">
        <span className="text-[11px] text-slate-400">Dock Queue</span>
        <span className="font-mono text-xs font-bold text-telemetry-yellow">{loader.stagingCount}</span>
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-navy-700/90 bg-navy-900/90 px-3 py-1.5 backdrop-blur">
        <XCircle className="h-3.5 w-3.5 text-telemetry-red" />
        <span className="text-[11px] text-slate-400">Rejected</span>
        <span className="font-mono text-xs font-bold text-white">{metrics.totalRejected}</span>
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-navy-700/90 bg-navy-900/90 px-3 py-1.5 backdrop-blur">
        <Clock className="h-3.5 w-3.5 text-slate-400" />
        <span className="text-[11px] text-slate-400">Avg Delivery</span>
        <span className="font-mono text-xs font-bold text-white">
          {metrics.averageDeliveryTimeSec > 0 ? `${metrics.averageDeliveryTimeSec.toFixed(1)}s` : '—'}
        </span>
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-navy-700/90 bg-navy-900/90 px-3 py-1.5 backdrop-blur">
        <Battery className="h-3.5 w-3.5 text-telemetry-green" />
        <span className="text-[11px] text-slate-400">AGV</span>
        <span className="font-mono text-xs font-bold text-white">
          {Math.round(truck.batteryPct)}% ({truck.status})
        </span>
      </div>
    </div>
  );
};
