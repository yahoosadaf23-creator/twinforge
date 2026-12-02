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
      color: 'text-telemetry-cyan',
    },
    {
      label: 'Energy Consumption',
      value: `${metrics.energyConsumedKwh.toFixed(3)} kWh`,
      icon: BatteryCharging,
      color: 'text-aws-orange',
    },
    {
      label: 'Truck Utilization',
      value: `${metrics.truckUtilizationPct.toFixed(1)}%`,
      icon: Gauge,
      color: 'text-telemetry-green',
    },
    {
      label: 'Sorting Accuracy',
      value: `${metrics.sortingAccuracyPct.toFixed(1)}%`,
      icon: Activity,
      color: 'text-telemetry-cyan',
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="border-b border-navy-800 pb-4">
        <h1 className="text-xl font-bold text-white">Factory Telemetry Analytics</h1>
        <p className="mt-1 text-xs text-slate-400">
          Live sorting throughput, colour breakdown, delivery latency, distance, energy, and AGV utilization.
        </p>
      </div>

      {/* Analytics KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="rounded-xl border border-navy-800 bg-navy-900 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{k.label}</span>
                <Icon className={`h-4 w-4 ${k.color}`} />
              </div>
              <p className={`mt-2 font-mono text-2xl font-bold ${k.color}`}>{k.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Box Sorting Over Time */}
        <div className="rounded-xl border border-navy-800 bg-navy-900 p-5">
          <h2 className="mb-3 text-sm font-semibold text-white">Box Sorting Over Time</h2>
          <div className="h-64 w-full">
            {telemetryHistory.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                Start simulation to record time-series throughput samples.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={telemetryHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="simTimeSec" stroke="#94a3b8" fontSize={11} unit="s" />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#091224', borderColor: '#17294d', fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="generated" stroke="#ff9900" fill="#ff9900" fillOpacity={0.2} name="Generated" />
                  <Area type="monotone" dataKey="sorted" stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.2} name="Sorted" />
                  <Area type="monotone" dataKey="delivered" stroke="#22c55e" fill="#22c55e" fillOpacity={0.2} name="Delivered" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Colour-wise Sorting Statistics */}
        <div className="rounded-xl border border-navy-800 bg-navy-900 p-5">
          <h2 className="mb-3 text-sm font-semibold text-white">Colour-Wise Delivered Inventory</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={colorStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="color" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#091224', borderColor: '#17294d', fontSize: 12 }}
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
      <div className="rounded-xl border border-navy-800 bg-navy-900 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Delivery Time per Box (Last 15 Deliveries)</h2>
          <span className="font-mono text-xs text-slate-400">
            Average: {metrics.averageDeliveryTimeSec > 0 ? `${metrics.averageDeliveryTimeSec.toFixed(1)}s` : '—'}
          </span>
        </div>
        <div className="h-60 w-full">
          {recentDeliveryChart.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              Deliveries will appear here as boxes reach storage zones.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={recentDeliveryChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="boxId" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} unit="s" />
                <Tooltip
                  contentStyle={{ backgroundColor: '#091224', borderColor: '#17294d', fontSize: 12 }}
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
