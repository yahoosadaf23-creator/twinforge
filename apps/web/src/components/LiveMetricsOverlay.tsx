import React from 'react';
import { Battery, Box, CheckCircle2, Clock, PackageCheck, Truck, XCircle } from 'lucide-react';
import { useFactoryStore } from '../store/useFactoryStore';

export const LiveMetricsOverlay: React.FC = () => {
  const metrics = useFactoryStore((s) => s.metrics);
  const loader = useFactoryStore((s) => s.loader);
  const truck = useFactoryStore((s) => s.truck);

  const cards = [
    {
      label: 'Boxes Generated',
      value: metrics.totalGenerated,
      icon: Box,
      iconColor: 'text-[#F59E0B]',
      badgeBg: 'bg-amber-50',
      valueColor: 'text-[#172B4D]',
    },
    {
      label: 'Boxes Sorted',
      value: metrics.totalSorted,
      icon: CheckCircle2,
      iconColor: 'text-[#2563EB]',
      badgeBg: 'bg-blue-50',
      valueColor: 'text-[#172B4D]',
    },
    {
      label: 'Delivered',
      value: metrics.totalDelivered,
      icon: PackageCheck,
      iconColor: 'text-[#16A34A]',
      badgeBg: 'bg-emerald-50',
      valueColor: 'text-[#16A34A]',
    },
    {
      label: 'Dock Queue',
      value: loader.stagingCount,
      icon: Truck,
      iconColor: 'text-[#F59E0B]',
      badgeBg: 'bg-amber-50',
      valueColor: 'text-[#172B4D]',
    },
    {
      label: 'Rejected',
      value: metrics.totalRejected,
      icon: XCircle,
      iconColor: 'text-[#DC2626]',
      badgeBg: 'bg-red-50',
      valueColor: 'text-[#DC2626]',
    },
    {
      label: 'Avg Delivery',
      value: metrics.averageDeliveryTimeSec > 0 ? `${metrics.averageDeliveryTimeSec.toFixed(1)}s` : '—',
      icon: Clock,
      iconColor: 'text-[#2563EB]',
      badgeBg: 'bg-blue-50',
      valueColor: 'text-[#172B4D]',
    },
    {
      label: `AGV (${truck.status})`,
      value: `${Math.round(truck.batteryPct)}%`,
      icon: Battery,
      iconColor: truck.batteryPct > 25 ? 'text-[#16A34A]' : 'text-[#DC2626]',
      badgeBg: truck.batteryPct > 25 ? 'bg-emerald-50' : 'bg-red-50',
      valueColor: 'text-[#172B4D]',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2.5 shadow-sm"
          >
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-[#64748B]">{card.label}</p>
              <p className={`mt-0.5 font-mono text-base font-bold ${card.valueColor}`}>{card.value}</p>
            </div>
            <div className={`ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${card.badgeBg}`}>
              <Icon className={`h-4 w-4 ${card.iconColor}`} />
            </div>
          </div>
        );
      })}
    </div>
  );
};
