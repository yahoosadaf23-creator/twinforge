import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, BatteryCharging, Gauge, Route } from 'lucide-react';
import { useFactoryStore } from '../store/useFactoryStore';
import { BOX_COLOR_HEX } from '../services/seededRng';

export const AdminAnalyticsPage: React.FC = () => {
  const telemetryHistory = useFactoryStore((s) => s.telemetryHistory);
  const deliveryHistory = useFactoryStore((s) => s.deliveryHistory);
  const zones = useFactoryStore((s) => s.zones);
  const truck = useFactoryStore((s) => s.truck);
  const metrics = useFactoryStore((s) => s.metrics);

  const colorStats = [
    { color: 'RED', count: zones.RED_ZONE.boxCount, hex: BOX_COLOR_HEX.RED },
    { color: 'BLUE', count: zones.BLUE_ZONE.boxCount, hex: BOX_COLOR_HEX.BLUE },
    { color: 'GREEN', count: zones.GREEN_ZONE.boxCount, hex: BOX_COLOR_HEX.GREEN },
    { color: 'YELLOW', count: zones.YELLOW_ZONE.boxCount, hex: BOX_COLOR_HEX.YELLOW },
  ];

  const recentDeliveryChart = deliveryHistory
    .slice(0, 15)
    .reverse()
    .map((d) => ({
      boxId: d.boxId.replace('BOX-', '#'),
      deliveryTimeSec: d.deliveryTimeSec,
      hex: BOX_COLOR_HEX[d.color],
    }));

  const kpis = [
    {
      label: 'Travel Distance',
      value: `${truck.totalDistanceMeters.toFixed(1)} m`,
      icon: Route,
      color: 'text-[#2563EB]',
      bg: 'bg-blue-50',
    },
    {
      label: 'Energy Consumption',
      value: `${metrics.energyConsumedKwh.toFixed(3)} kWh`,
      icon: BatteryCharging,
      color: 'text-[#F59E0B]',
      bg: 'bg-amber-50',
    },
    {
      label: 'Truck Utilization',
      value: `${metrics.truckUtilizationPct.toFixed(1)}%`,
      icon: Gauge,
      color: 'text-[#16A34A]',
      bg: 'bg-emerald-50',
    },
    {
      label: 'Sorting Accuracy',
      value: `${metrics.sortingAccuracyPct.toFixed(1)}%`,
      icon: Activity,
      color: 'text-[#2563EB]',
      bg: 'bg-blue-50',
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="border-b border-[#E2E8F0] pb-4">
        <h1 className="text-xl font-bold text-[#172B4D]">Factory Telemetry Analytics</h1>
        <p className="mt-1 text-xs text-[#64748B]">
          Live sorting throughput, colour breakdown, delivery latency, distance, energy, and AGV utilization.
        </p>
      </div>

      {/* Analytics KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="flex items-center justify-between rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-sm">
              <div>
                <span className="text-xs font-medium text-[#64748B]">{k.label}</span>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#172B4D]">{k.value}</p>
              </div>
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${k.bg}`}>
                <Icon className={`h-5 w-5 ${k.color}`} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Box Sorting Over Time */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-[#172B4D]">Box Sorting Over Time</h2>
          <div className="h-64 w-full">
            {telemetryHistory.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[#64748B]">
                Start simulation to record time-series throughput samples.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={telemetryHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="simTimeSec" stroke="#64748B" fontSize={11} unit="s" />
                  <YAxis stroke="#64748B" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: 12,
                      color: '#172B4D',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="generated" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.18} name="Generated" />
                  <Area type="monotone" dataKey="sorted" stroke="#2563EB" fill="#2563EB" fillOpacity={0.18} name="Sorted" />
                  <Area type="monotone" dataKey="delivered" stroke="#16A34A" fill="#16A34A" fillOpacity={0.18} name="Delivered" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Colour-wise Sorting Statistics */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-[#172B4D]">Colour-Wise Delivered Inventory</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={colorStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="color" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: 12,
                    color: '#172B4D',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="Delivered Boxes" radius={[6, 6, 0, 0]}>
                  {colorStats.map((entry) => (
                    <Cell key={entry.color} fill={entry.hex} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Delivery Time Chart */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#172B4D]">Delivery Time per Box (Last 15 Deliveries)</h2>
          <span className="font-mono text-xs text-[#64748B]">
            Average: {metrics.averageDeliveryTimeSec > 0 ? `${metrics.averageDeliveryTimeSec.toFixed(1)}s` : '—'}
          </span>
        </div>
        <div className="h-60 w-full">
          {recentDeliveryChart.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-[#64748B]">
              Deliveries will appear here as boxes reach storage zones.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={recentDeliveryChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="boxId" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} unit="s" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: 12,
                    color: '#172B4D',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="deliveryTimeSec" name="Delivery Time (s)" radius={[4, 4, 0, 0]}>
                  {recentDeliveryChart.map((entry) => (
                    <Cell key={entry.boxId} fill={entry.hex} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
};
