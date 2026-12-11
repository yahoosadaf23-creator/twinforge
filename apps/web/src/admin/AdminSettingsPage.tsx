import React, { useState } from 'react';
import { Cloud, Radio, Settings, WifiOff } from 'lucide-react';
import type { BoxColor } from '@twinforge/shared-types';
import { useFactoryStore } from '../store/useFactoryStore';
import { BOX_COLOR_HEX } from '../services/seededRng';
import { getAwsEndpointConfig } from '../services/factoryAdapter';
import { getRolePermissions } from './rbac';

export const AdminSettingsPage: React.FC = () => {
  const colorDistribution = useFactoryStore((s) => s.colorDistribution);
  const spawnIntervalSec = useFactoryStore((s) => s.spawnIntervalSec);
  const autoSpawnEnabled = useFactoryStore((s) => s.autoSpawnEnabled);
  const speedMultiplier = useFactoryStore((s) => s.speedMultiplier);
  const seed = useFactoryStore((s) => s.seed);
  const dataSourceMode = useFactoryStore((s) => s.dataSourceMode);
  const awsStatus = useFactoryStore((s) => s.awsStatus);
  const awsError = useFactoryStore((s) => s.awsError);
  const mqttMode = useFactoryStore((s) => s.mqttMode);
  const shadows = useFactoryStore((s) => s.shadows);
  const mqttLogs = useFactoryStore((s) => s.mqttLogs);
  const userSession = useFactoryStore((s) => s.userSession);

  const setColorDistribution = useFactoryStore((s) => s.setColorDistribution);
  const setSpawnIntervalSec = useFactoryStore((s) => s.setSpawnIntervalSec);
  const toggleAutoSpawn = useFactoryStore((s) => s.toggleAutoSpawn);
  const setSpeedMultiplier = useFactoryStore((s) => s.setSpeedMultiplier);
  const setSeed = useFactoryStore((s) => s.setSeed);
  const connectAwsCloud = useFactoryStore((s) => s.connectAwsCloud);
  const disconnectAwsCloud = useFactoryStore((s) => s.disconnectAwsCloud);
  const switchToLocalSimulation = useFactoryStore((s) => s.switchToLocalSimulation);

  const [seedInput, setSeedInput] = useState(String(seed));
  const canEdit = getRolePermissions(userSession.role).canEditSettings;
  const awsConfig = getAwsEndpointConfig();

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
      <div className="border-b border-[#E2E8F0] pb-4">
        <h1 className="flex items-center gap-2 text-xl font-bold text-[#172B4D]">
          <Settings className="h-5 w-5 text-[#2563EB]" />
          AWS Cloud, IoT Core MQTT & Digital Twin Settings
        </h1>
        <p className="mt-1 text-xs text-[#64748B]">
          All factory decisions, batching, route calculations, and telemetry execute exclusively in AWS Cloud & AWS IoT services.
          {!canEdit && (
            <span className="ml-2 font-semibold text-[#D97706]">
              (Admin Cognito role required to modify settings)
            </span>
          )}
        </p>
      </div>

      {/* AWS Cloud & IoT Core Bridge */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#172B4D]">
              {dataSourceMode === 'AWS_CONNECTED' ? (
                <Cloud className="h-4 w-4 text-[#16A34A]" />
              ) : (
                <WifiOff className="h-4 w-4 text-[#F59E0B]" />
              )}
              AWS Cloud Adapter: <span className="font-mono text-[#2563EB]">{dataSourceMode}</span>
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              {awsConfig
                ? `API Gateway: ${awsConfig.apiBaseUrl} · TwinMaker Workspace: ${awsConfig.twinMakerWorkspaceId}`
                : 'Set VITE_API_BASE_URL and VITE_WS_URL in apps/web/.env to connect to deployed AWS API Gateway.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!canEdit || dataSourceMode === 'LOCAL_MOCK'}
              onClick={switchToLocalSimulation}
              className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-[#2563EB] hover:bg-blue-100 disabled:opacity-50"
            >
              Use Local Simulation
            </button>
            <button
              type="button"
              disabled={!canEdit || dataSourceMode === 'AWS_DISCONNECTED'}
              onClick={disconnectAwsCloud}
              className="rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] px-3.5 py-2 text-xs font-semibold text-[#172B4D] hover:bg-slate-200/70 disabled:opacity-50"
            >
              Disconnect AWS
            </button>
            <button
              type="button"
              disabled={!canEdit}
              onClick={connectAwsCloud}
              className="flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              <Radio className="h-3.5 w-3.5" />
              Connect AWS Cloud
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3 border-t border-[#E2E8F0] pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 font-mono">
            <span className="text-[#64748B]">
              WebSocket: <strong className="text-[#2563EB]">{awsStatus}</strong>
            </span>
            {mqttMode && (
              <span className="text-[#64748B]">
                IoT Transport: <strong className="text-[#16A34A]">{mqttMode}</strong>
              </span>
            )}
          </div>
          {awsError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[#DC2626]">
              {awsError}
            </p>
          )}

          {Object.keys(shadows).length > 0 && (
            <div className="grid gap-3 md:grid-cols-2">
              {Object.values(shadows).map((doc) => (
                <div
                  key={doc.thingName}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] p-3 font-mono text-[11px]"
                >
                  <p className="font-bold text-[#2563EB]">{doc.thingName} (v{doc.version})</p>
                  <p className="mt-1 text-[#64748B]">
                    desired: <span className="text-[#172B4D]">{JSON.stringify(doc.desired)}</span>
                  </p>
                  <p className="mt-0.5 text-[#64748B]">
                    reported: <span className="text-[#16A34A]">{JSON.stringify(doc.reported)}</span>
                  </p>
                </div>
              ))}
            </div>
          )}

          {mqttLogs.length > 0 && (
            <div className="max-h-36 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] p-2.5 font-mono text-[11px]">
              {mqttLogs.slice(0, 12).map((log) => (
                <div key={log.id} className="py-0.5 text-[#172B4D]">
                  <span className="font-semibold text-[#2563EB]">[{log.direction}]</span> {log.topic}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Colour Distribution */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-[#172B4D]">Box Colour Distribution Weights (DynamoDB Config)</h2>
        <div className="space-y-3">
          {(['RED', 'BLUE', 'GREEN', 'YELLOW'] as BoxColor[]).map((color) => {
            const weight = colorDistribution[color];
            const pct = totalWeight > 0 ? Math.round((weight / totalWeight) * 100) : 0;
            return (
              <div key={color}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="flex items-center gap-2 font-semibold text-[#172B4D]">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: BOX_COLOR_HEX[color] }}
                    />
                    {color}
                  </span>
                  <span className="font-mono text-[#64748B]">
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
                  className="w-full accent-[#2563EB] disabled:opacity-50"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Generation Rate, Speed, and Seed */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
          <h2 className="text-sm font-bold text-[#172B4D]">Generation & Workflow Timing</h2>
          <div>
            <label className="mb-1 flex justify-between text-xs text-[#64748B]">
              <span>Box Spawn Interval</span>
              <span className="font-mono font-semibold text-[#172B4D]">
                {spawnIntervalSec.toFixed(1)}s
              </span>
            </label>
            <input
              type="range"
              min={1.0}
              max={10.0}
              step={0.5}
              disabled={!canEdit}
              value={spawnIntervalSec}
              onChange={(e) => setSpawnIntervalSec(Number(e.target.value))}
              className="w-full accent-[#2563EB] disabled:opacity-50"
            />
          </div>

          <div>
            <label className="mb-1 flex justify-between text-xs text-[#64748B]">
              <span>Simulation Speed</span>
              <span className="font-mono font-semibold text-[#172B4D]">{speedMultiplier}x</span>
            </label>
            <input
              type="range"
              min={0.5}
              max={4}
              step={0.5}
              disabled={!canEdit}
              value={speedMultiplier}
              onChange={(e) => setSpeedMultiplier(Number(e.target.value))}
              className="w-full accent-[#2563EB] disabled:opacity-50"
            />
          </div>

          <button
            type="button"
            disabled={!canEdit}
            onClick={toggleAutoSpawn}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] py-2 text-xs font-semibold text-[#172B4D] hover:bg-slate-200/70 disabled:opacity-50"
          >
            Auto-Spawn: {autoSpawnEnabled ? 'ENABLED' : 'DISABLED'}
          </button>
        </div>

        <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
          <h2 className="text-sm font-bold text-[#172B4D]">Reproducibility & AWS Orchestration</h2>
          <div>
            <label className="mb-1 block text-xs text-[#64748B]">Deterministic PRNG Seed</label>
            <div className="flex gap-2">
              <input
                type="number"
                disabled={!canEdit}
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] px-3 py-1.5 font-mono text-xs text-[#172B4D] focus:border-[#2563EB] focus:outline-none disabled:opacity-50"
              />
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setSeed(Number(seedInput))}
                className="rounded-xl bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Apply
              </button>
            </div>
          </div>
          <p className="text-[11px] text-[#64748B]">
            In AWS_CONNECTED mode, commands route via Amazon API Gateway → AWS Lambda → AWS IoT Core Shadows & Step Functions. In LOCAL_MOCK mode, commands execute deterministically inside the in-browser FactorySimulationEngine.
          </p>
        </div>
      </div>
    </div>
  );
};
