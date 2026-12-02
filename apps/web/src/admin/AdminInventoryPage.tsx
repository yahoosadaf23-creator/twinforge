import React, { useState } from 'react';
import { Package } from 'lucide-react';
import type { BoxColor } from '@twinforge/shared-types';
import { useFactoryStore } from '../store/useFactoryStore';
import { STORAGE_ZONE_CONFIG } from '../store/factoryLayout';
import { BOX_COLOR_HEX } from '../services/seededRng';

export const AdminInventoryPage: React.FC = () => {
  const zones = useFactoryStore((s) => s.zones);
  const boxes = useFactoryStore((s) => s.boxes);
  const deliveryHistory = useFactoryStore((s) => s.deliveryHistory);
  const [colorFilter, setColorFilter] = useState<BoxColor | 'ALL'>('ALL');

  const totalStored = Object.values(zones).reduce((acc, z) => acc + z.boxCount, 0);
  const totalCapacity = Object.values(zones).reduce((acc, z) => acc + z.capacity, 0);

  const filteredBoxes =
    colorFilter === 'ALL' ? boxes : boxes.filter((b) => b.trueColor === colorFilter);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-navy-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-white">Colour-Wise Inventory & Delivery History</h1>
          <p className="mt-1 text-xs text-slate-400">
            Live zone counts, available warehouse storage ({totalCapacity - totalStored} slots free), and delivery ledger.
          </p>
        </div>
        <div className="rounded-lg border border-navy-800 bg-navy-900 px-3.5 py-2 font-mono text-xs text-slate-200">
          Warehouse Fill: <span className="font-bold text-telemetry-cyan">{totalStored}</span> / {totalCapacity}
        </div>
      </div>

      {/* 4 Colour Zone Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STORAGE_ZONE_CONFIG.map((cfg) => {
          const z = zones[cfg.id];
          const avail = z.capacity - z.boxCount;
          return (
            <div key={cfg.id} className="rounded-xl border border-navy-800 bg-navy-900 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">{z.name}</span>
                <span
                  className="h-3 w-3 rounded-sm"
                  style={{ backgroundColor: BOX_COLOR_HEX[cfg.color] }}
                />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-white">{z.boxCount}</p>
              <p className="mt-1 text-[11px] text-slate-400">
                Available storage: <span className="font-mono text-slate-200">{avail}</span> / {z.capacity}
              </p>
            </div>
          );
        })}
      </div>

      {/* Delivery History Table */}
      <div className="rounded-xl border border-navy-800 bg-navy-900 p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
          <Package className="h-4 w-4 text-telemetry-green" />
          Delivery History ({deliveryHistory.length})
        </h2>
        {deliveryHistory.length === 0 ? (
          <p className="text-xs text-slate-400">
            No completed deliveries yet. Start the simulation to watch boxes reach their colour zones.
          </p>
        ) : (
          <div className="max-h-64 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-navy-800 font-mono text-[11px] text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Box ID</th>
                  <th className="py-2 pr-3">Colour</th>
                  <th className="py-2 pr-3">Destination Zone</th>
                  <th className="py-2 pr-3">Weight</th>
                  <th className="py-2 pr-3">Delivery Time</th>
                  <th className="py-2">Delivered @ Sim</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-800/70">
                {deliveryHistory.map((rec) => (
                  <tr key={`${rec.boxId}-${rec.deliveredAtSimSec}`} className="text-slate-200">
                    <td className="py-2 pr-3 font-mono">{rec.boxId}</td>
                    <td className="py-2 pr-3">
                      <span
                        className="inline-flex items-center gap-1.5 font-mono text-[11px]"
                        style={{ color: BOX_COLOR_HEX[rec.color] }}
                      >
                        {rec.color}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono">{rec.zoneId}</td>
                    <td className="py-2 pr-3 font-mono">{rec.weightKg.toFixed(1)} kg</td>
                    <td className="py-2 pr-3 font-mono text-telemetry-cyan">{rec.deliveryTimeSec.toFixed(1)}s</td>
                    <td className="py-2 font-mono text-slate-400">{rec.deliveredAtSimSec.toFixed(1)}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Live Box Ledger */}
      <div className="rounded-xl border border-navy-800 bg-navy-900 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Active Box Ledger ({filteredBoxes.length})</h2>
          <div className="flex gap-1">
            {(['ALL', 'RED', 'BLUE', 'GREEN', 'YELLOW'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColorFilter(c)}
                className={`rounded px-2 py-1 font-mono text-[11px] font-medium transition ${
                  colorFilter === c
                    ? 'bg-telemetry-cyan text-navy-950'
                    : 'bg-navy-800 text-slate-300 hover:bg-navy-700'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        {filteredBoxes.length === 0 ? (
          <p className="text-xs text-slate-400">No boxes matching filter.</p>
        ) : (
          <div className="max-h-64 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-navy-800 font-mono text-[11px] text-slate-400">
                <tr>
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">Colour</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Confidence</th>
                  <th className="py-2">Destination</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-800/70">
                {filteredBoxes.slice(-30).reverse().map((b) => (
                  <tr key={b.id} className="text-slate-200">
                    <td className="py-1.5 pr-3 font-mono">{b.id}</td>
                    <td className="py-1.5 pr-3 font-mono" style={{ color: BOX_COLOR_HEX[b.trueColor] }}>
                      {b.trueColor}
                    </td>
                    <td className="py-1.5 pr-3 font-mono text-[11px]">{b.status}</td>
                    <td className="py-1.5 pr-3 font-mono">
                      {b.confidence !== null ? `${Math.round(b.confidence * 100)}%` : '—'}
                    </td>
                    <td className="py-1.5 font-mono text-slate-400">{b.destinationZone ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
