import React, { useState } from 'react';
import { Package } from 'lucide-react';
import type { BoxColor } from '@twinforge/shared-types';
import { useFactoryStore } from '../store/useFactoryStore';
import { STORAGE_ZONE_CONFIG } from '../store/factoryLayout';
import { BOX_COLOR_HEX } from '../services/seededRng';

export const AdminInventoryPage: React.FC = () => {
  const zones = useFactoryStore((s) => s.zones);
  const boxes = useFactoryStore((s) => s.boxes);
  const batches = useFactoryStore((s) => s.batches);
  const deliveryHistory = useFactoryStore((s) => s.deliveryHistory);
  const [colorFilter, setColorFilter] = useState<BoxColor | 'ALL'>('ALL');

  const totalStored = Object.values(zones).reduce((acc, z) => acc + z.boxCount, 0);
  const totalCapacity = Object.values(zones).reduce((acc, z) => acc + z.capacity, 0);

  const filteredBoxes =
    colorFilter === 'ALL' ? boxes : boxes.filter((b) => b.trueColor === colorFilter);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Colour-Wise Inventory & Delivery History</h1>
          <p className="mt-1 text-xs text-[#64748B]">
            Live zone counts, available warehouse storage ({totalCapacity - totalStored} slots free), and delivery ledger.
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2 font-mono text-xs text-[#172B4D] shadow-sm">
          Warehouse Fill: <span className="font-bold text-[#2563EB]">{totalStored}</span> / {totalCapacity}
        </div>
      </div>

      {/* 4 Colour Zone Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STORAGE_ZONE_CONFIG.map((cfg) => {
          const z = zones[cfg.id];
          const avail = z.capacity - z.boxCount;
          return (
            <div key={cfg.id} className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#172B4D]">{z.name}</span>
                <span
                  className="h-3 w-3 rounded-sm"
                  style={{ backgroundColor: BOX_COLOR_HEX[cfg.color] }}
                />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#172B4D]">{z.boxCount}</p>
              <p className="mt-1 text-[11px] text-[#64748B]">
                Available storage: <span className="font-mono font-semibold text-[#172B4D]">{avail}</span> / {z.capacity}
              </p>
            </div>
          );
        })}
      </div>

      {/* AWS DynamoDB Colour Batches */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#172B4D]">
          <Package className="h-4 w-4 text-[#2563EB]" />
          AWS DynamoDB Colour Batches ({batches.length})
        </h2>
        {batches.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            No Step Functions / BatchManagerLambda batches recorded yet.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {batches.slice(0, 12).map((batch) => (
              <div
                key={batch.batchId}
                className="rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] p-3 text-xs"
              >
                <div className="flex items-center justify-between font-mono">
                  <span className="font-bold text-[#172B4D]">{batch.batchId}</span>
                  <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#2563EB]">
                    {batch.status}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-[#64748B]">
                  {batch.color} → {batch.targetZone} · {batch.boxIds.length} box(es) ·{' '}
                  {batch.totalWeightKg.toFixed(1)} kg
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delivery History Table */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#172B4D]">
          <Package className="h-4 w-4 text-[#16A34A]" />
          Delivery History ({deliveryHistory.length})
        </h2>
        {deliveryHistory.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            No completed deliveries yet. Start the simulation to watch boxes reach their colour zones.
          </p>
        ) : (
          <div className="max-h-64 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] font-mono text-[11px] text-[#64748B]">
                <tr>
                  <th className="py-2 pr-3">Box ID</th>
                  <th className="py-2 pr-3">Colour</th>
                  <th className="py-2 pr-3">Destination Zone</th>
                  <th className="py-2 pr-3">Weight</th>
                  <th className="py-2 pr-3">Delivery Time</th>
                  <th className="py-2">Delivered @ Sim</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {deliveryHistory.map((rec) => (
                  <tr key={`${rec.boxId}-${rec.deliveredAtSimSec}`} className="text-[#172B4D] hover:bg-[#F4F7FB]">
                    <td className="py-2 pr-3 font-mono font-semibold">{rec.boxId}</td>
                    <td className="py-2 pr-3">
                      <span
                        className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold"
                        style={{ color: BOX_COLOR_HEX[rec.color] }}
                      >
                        {rec.color}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono">{rec.zoneId}</td>
                    <td className="py-2 pr-3 font-mono">{rec.weightKg.toFixed(1)} kg</td>
                    <td className="py-2 pr-3 font-mono font-semibold text-[#2563EB]">{rec.deliveryTimeSec.toFixed(1)}s</td>
                    <td className="py-2 font-mono text-[#64748B]">{rec.deliveredAtSimSec.toFixed(1)}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Live Box Ledger */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#172B4D]">Active Box Ledger ({filteredBoxes.length})</h2>
          <div className="flex gap-1">
            {(['ALL', 'RED', 'BLUE', 'GREEN', 'YELLOW'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColorFilter(c)}
                className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  colorFilter === c
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#F4F7FB] text-[#64748B] hover:text-[#172B4D]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        {filteredBoxes.length === 0 ? (
          <p className="text-xs text-[#64748B]">No boxes matching filter.</p>
        ) : (
          <div className="max-h-64 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] font-mono text-[11px] text-[#64748B]">
                <tr>
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">Colour</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Confidence</th>
                  <th className="py-2">Destination</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredBoxes.slice(-30).reverse().map((b) => (
                  <tr key={b.id} className="text-[#172B4D] hover:bg-[#F4F7FB]">
                    <td className="py-1.5 pr-3 font-mono font-semibold">{b.id}</td>
                    <td className="py-1.5 pr-3 font-mono font-bold" style={{ color: BOX_COLOR_HEX[b.trueColor] }}>
                      {b.trueColor}
                    </td>
                    <td className="py-1.5 pr-3 font-mono text-[11px]">{b.status}</td>
                    <td className="py-1.5 pr-3 font-mono">
                      {b.confidence !== null ? `${Math.round(b.confidence * 100)}%` : '—'}
                    </td>
                    <td className="py-1.5 font-mono text-[#64748B]">{b.destinationZone ?? '—'}</td>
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
