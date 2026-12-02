import React from 'react';
import { FactoryScene } from '../factory/FactoryScene';
import { SimulationToolbar } from '../components/SimulationToolbar';
import { ObjectInspectorPanel } from '../components/ObjectInspectorPanel';
import { LiveMetricsOverlay } from '../components/LiveMetricsOverlay';
import { SceneControlSidebar } from '../components/SceneControlSidebar';

export const FactoryPage: React.FC = () => {
  return (
    <main className="flex flex-1 flex-col gap-3 overflow-hidden bg-[#F4F7FB] p-3.5">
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
            Click any 3D machine, scanner, truck, box, or storage zone to inspect live properties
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
