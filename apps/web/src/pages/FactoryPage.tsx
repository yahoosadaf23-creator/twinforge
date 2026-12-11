import React, { useEffect } from 'react';
import { CloudOff, Radio } from 'lucide-react';
import { FactoryScene } from '../factory/FactoryScene';
import { SimulationToolbar } from '../components/SimulationToolbar';
import { ObjectInspectorPanel } from '../components/ObjectInspectorPanel';
import { LiveMetricsOverlay } from '../components/LiveMetricsOverlay';
import { SceneControlSidebar } from '../components/SceneControlSidebar';
import { useFactoryStore } from '../store/useFactoryStore';
import { getAwsEndpointConfig } from '../services/factoryAdapter';

export const FactoryPage: React.FC = () => {
  const dataSourceMode = useFactoryStore((s) => s.dataSourceMode);
  const awsStatus = useFactoryStore((s) => s.awsStatus);
  const awsError = useFactoryStore((s) => s.awsError);
  const userSession = useFactoryStore((s) => s.userSession);
  const connectAwsCloud = useFactoryStore((s) => s.connectAwsCloud);
  const switchToLocalSimulation = useFactoryStore((s) => s.switchToLocalSimulation);
  const hasAwsConfig = Boolean(getAwsEndpointConfig());

  useEffect(() => {
    if (
      userSession.authenticated &&
      userSession.authProvider === 'COGNITO' &&
      dataSourceMode !== 'LOCAL_MOCK' &&
      hasAwsConfig &&
      awsStatus === 'DISCONNECTED'
    ) {
      connectAwsCloud();
    }
  }, [userSession.authenticated, userSession.authProvider, dataSourceMode, hasAwsConfig, awsStatus, connectAwsCloud]);

  return (
    <main className="flex flex-1 flex-col gap-3 overflow-hidden bg-[#F4F7FB] p-3.5">
      {dataSourceMode === 'AWS_DISCONNECTED' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <CloudOff className="h-4 w-4 shrink-0 text-[#D97706]" />
            <span>
              <strong>AWS Cloud Disconnected:</strong>{' '}
              {awsError ?? 'Connect to AWS API Gateway & IoT Core or switch to Offline Local Simulation.'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={switchToLocalSimulation}
              className="rounded-lg border border-blue-200 bg-[#FFFFFF] px-3 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-blue-50"
            >
              Use Local Simulation
            </button>
            {hasAwsConfig && (
              <button
                type="button"
                onClick={connectAwsCloud}
                className="flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
              >
                <Radio className="h-3 w-3" />
                Reconnect AWS
              </button>
            )}
          </div>
        </div>
      )}

      {/* Horizontal Row of Premium KPI Cards */}
      <LiveMetricsOverlay />

      {/* Structured 3-Column Workspace: Left Collapsible Controls + Central 3D Viewport + Right Inspector */}
      <div className="flex min-h-0 flex-1 gap-3">
        <SceneControlSidebar />

        {/* Central 3D Factory Viewport */}
        <div className="relative flex-1 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#E8EFF7] shadow-sm">
          <FactoryScene />

          {/* Subtle Hint Badge */}
          <div className="pointer-events-none absolute left-4 top-3 z-10 hidden rounded-lg border border-[#E2E8F0] bg-[#FFFFFF]/90 px-3 py-1.5 text-[11px] font-medium text-[#64748B] shadow-sm backdrop-blur md:block">
            Click any 3D machine, scanner, truck, box, or storage zone to inspect live AWS twin properties
          </div>

          {/* Compact Bottom Simulation Control Dock */}
          <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 flex w-[calc(100%-2rem)] max-w-4xl -translate-x-1/2 justify-center">
            <SimulationToolbar />
          </div>
        </div>

        {/* Contextual Right Inspector Panel */}
        <ObjectInspectorPanel />
      </div>
    </main>
  );
};
