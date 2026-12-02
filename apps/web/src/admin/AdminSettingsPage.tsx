import React, { useState } from 'react';
import { Radio, Settings, WifiOff } from 'lucide-react';
import type { BoxColor } from '@twinforge/shared-types';
import { useFactoryStore } from '../store/useFactoryStore';
import { BOX_COLOR_HEX } from '../services/seededRng';
import { getRolePermissions } from './rbac';

export const AdminSettingsPage: React.FC = () => {
  const colorDistribution = useFactoryStore((s) => s.colorDistribution);
  const spawnIntervalSec = useFactoryStore((s) => s.spawnIntervalSec);
  const autoSpawnEnabled = useFactoryStore((s) => s.autoSpawnEnabled);
  const speedMultiplier = useFactoryStore((s) => s.speedMultiplier);
  const seed = useFactoryStore((s) => s.seed);
  const dataSourceMode = useFactoryStore((s) => s.dataSourceMode);
  const backendStatus = useFactoryStore((s) => s.backendStatus);
  const backendError = useFactoryStore((s) => s.backendError);
  const mqttMode = useFactoryStore((s) => s.mqttMode);
  const shadows = useFactoryStore((s) => s.shadows);
  const mqttLogs = useFactoryStore((s) => s.mqttLogs);
  const userSession = useFactoryStore((s) => s.userSession);

  const setColorDistribution = useFactoryStore((s) => s.setColorDistribution);
  const setSpawnIntervalSec = useFactoryStore((s) => s.setSpawnIntervalSec);
  const toggleAutoSpawn = useFactoryStore((s) => s.toggleAutoSpawn);
  const setSpeedMultiplier = useFactoryStore((s) => s.setSpeedMultiplier);
  const setSeed = useFactoryStore((s) => s.setSeed);
  const connectBackendSimulator = useFactoryStore((s) => s.connectBackendSimulator);
  const disconnectBackendSimulator = useFactoryStore((s) => s.disconnectBackendSimulator);

  const [seedInput, setSeedInput] = useState(String(seed));
  const canEdit = getRolePermissions(userSession.role).canEditSettings;

  const totalWeight =
    colorDistribution.RED +
    colorDistribution.BLUE +
    colorDistribution.GREEN +
    colorDistribution.YELLOW;

  const updateColorWeight = (color: BoxColor, value: number) => {
    setColorDistribution({
      ...colorDistribution,
      [color]: value,
    });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="border-b border-navy-800 pb-4">
        <h1 className="flex items-center gap-2 text-xl font-bold text-white">
          <Settings className="h-5 w-5 text-aws-orange" />
          Simulation, Backend MQTT & Twin Settings
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Configure box colour distribution, generation rate, RNG seed, and Local vs Backend MQTT Simulator mode.
          {!canEdit && (
            <span className="ml-2 text-telemetry-yellow">
              (Admin role required to modify settings)
            </span>
          )}
        </p>
      </div>

      {/* Backend Simulator & MQTT Bridge */}
      <div className="rounded-xl border border-navy-800 bg-navy-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              {dataSourceMode === 'SIMULATOR_BACKEND' ? (
                <Radio className="h-4 w-4 text-telemetry-green" />
              ) : (
                <WifiOff className="h-4 w-4 text-telemetry-yellow" />
              )}
              Data Source Adapter: <span className="font-mono text-telemetry-cyan">{dataSourceMode}</span>
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Switch between in-browser local simulation and the Node.js + MQTT backend simulator (<code>npm run dev:sim</code> on port 4000).
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={!canEdit || dataSourceMode === 'LOCAL_MOCK'}
              onClick={disconnectBackendSimulator}
              className="rounded-lg border border-navy-700 bg-navy-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-navy-700 disabled:opacity-50"
            >
              Use Local Mock
            </button>
            <button
              type="button"
              disabled={!canEdit}
              onClick={connectBackendSimulator}
              className="rounded-lg bg-telemetry-cyan px-3 py-1.5 text-xs font-semibold text-navy-950 hover:brightness-110 disabled:opacity-50"
            >
              Connect Backend Simulator
            </button>
          </div>
        </div>

        {dataSourceMode === 'SIMULATOR_BACKEND' && (
          <div className="mt-4 space-y-3 border-t border-navy-800 pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-4 font-mono">
              <span>
                WebSocket: <strong className="text-telemetry-cyan">{backendStatus}</strong>
              </span>
              {mqttMode && (
                <span>
                  MQTT Transport: <strong className="text-aws-orange">{mqttMode}</strong>
                </span>
              )}
            </div>
            {backendError && (
              <p className="rounded bg-telemetry-red/15 px-3 py-2 text-telemetry-red">
                {backendError}
              </p>
            )}

            {Object.keys(shadows).length > 0 && (
              <div className="grid gap-3 md:grid-cols-2">
                {Object.values(shadows).map((doc) => (
                  <div
                    key={doc.thingName}
                    className="rounded-lg border border-navy-800 bg-navy-950/80 p-3 font-mono text-[11px]"
                  >
                    <p className="font-bold text-aws-orange">{doc.thingName} (v{doc.version})</p>
                    <p className="mt-1 text-slate-400">
                      desired: <span className="text-slate-200">{JSON.stringify(doc.desired)}</span>
                    </p>
                    <p className="mt-0.5 text-slate-400">
                      reported: <span className="text-telemetry-green">{JSON.stringify(doc.reported)}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}

            {mqttLogs.length > 0 && (
              <div className="max-h-36 overflow-y-auto rounded-lg border border-navy-800 bg-navy-950 p-2.5 font-mono text-[11px]">
                {mqttLogs.slice(0, 12).map((log) => (
                  <div key={log.id} className="py-0.5 text-slate-300">
                    <span className="text-telemetry-cyan">[{log.direction}]</span> {log.topic}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Colour Distribution */}
      <div className="rounded-xl border border-navy-800 bg-navy-900 p-5">
        <h2 className="mb-3 text-sm font-semibold text-white">Box Colour Distribution Weights</h2>
        <div className="space-y-3">
          {(['RED', 'BLUE', 'GREEN', 'YELLOW'] as BoxColor[]).map((color) => {
            const weight = colorDistribution[color];
            const pct = totalWeight > 0 ? Math.round((weight / totalWeight) * 100) : 0;
            return (
              <div key={color}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium text-slate-200">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: BOX_COLOR_HEX[color] }}
                    />
                    {color}
                  </span>
                  <span className="font-mono text-slate-300">
                    Weight: {weight} ({pct}%)
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  disabled={!canEdit}
                  value={weight}
                  onChange={(e) => updateColorWeight(color, Number(e.target.value))}
                  className="w-full accent-aws-orange disabled:opacity-50"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Generation Rate, Speed, and Seed */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-navy-800 bg-navy-900 p-5">
          <h2 className="text-sm font-semibold text-white">Generation & Timing</h2>
          <div>
            <label className="mb-1 flex justify-between text-xs text-slate-400">
              <span>Box Spawn Interval</span>
              <span className="font-mono text-white">{spawnIntervalSec.toFixed(1)}s</span>
            </label>
            <input
              type="range"
              min={1.0}
              max={10.0}
              step={0.5}
              disabled={!canEdit}
              value={spawnIntervalSec}
              onChange={(e) => setSpawnIntervalSec(Number(e.target.value))}
              className="w-full accent-telemetry-cyan disabled:opacity-50"
            />
          </div>

          <div>
            <label className="mb-1 flex justify-between text-xs text-slate-400">
              <span>Simulation Speed</span>
              <span className="font-mono text-white">{speedMultiplier}x</span>
            </label>
            <input
              type="range"
              min={0.5}
              max={4}
              step={0.5}
              disabled={!canEdit}
              value={speedMultiplier}
              onChange={(e) => setSpeedMultiplier(Number(e.target.value))}
              className="w-full accent-telemetry-cyan disabled:opacity-50"
            />
          </div>

          <button
            type="button"
            disabled={!canEdit}
            onClick={toggleAutoSpawn}
            className="w-full rounded-lg border border-navy-700 bg-navy-800 py-2 text-xs font-semibold text-white hover:bg-navy-700 disabled:opacity-50"
          >
            Auto-Spawn: {autoSpawnEnabled ? 'ENABLED' : 'DISABLED'}
          </button>
        </div>

        <div className="space-y-4 rounded-xl border border-navy-800 bg-navy-900 p-5">
          <h2 className="text-sm font-semibold text-white">Reproducibility & Seed</h2>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Deterministic PRNG Seed</label>
            <div className="flex gap-2">
              <input
                type="number"
                disabled={!canEdit}
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value)}
                className="w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-1.5 font-mono text-xs text-white focus:border-telemetry-cyan focus:outline-none disabled:opacity-50"
              />
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setSeed(Number(seedInput))}
                className="rounded-lg bg-aws-orange px-3 py-1.5 text-xs font-semibold text-navy-950 hover:brightness-110 disabled:opacity-50"
              >
                Apply
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-400">
            AWS IoT Core, IoT SiteWise, and TwinMaker cloud infrastructure is implemented in Phase 5.
          </p>
        </div>
      </div>
    </div>
  );
};
