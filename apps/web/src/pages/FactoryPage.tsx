import React from 'react';
import { FactoryScene } from '../factory/FactoryScene';
import { SimulationToolbar } from '../components/SimulationToolbar';
import { ObjectInspectorPanel } from '../components/ObjectInspectorPanel';
import { LiveMetricsOverlay } from '../components/LiveMetricsOverlay';

export const FactoryPage: React.FC = () => {
  return (
    <main className="relative flex-1 overflow-hidden bg-navy-950">
      {/* Main 3D Factory Viewport */}
      <FactoryScene />

      {/* Top-left Live Telemetry Strip */}
      <div className="pointer-events-none absolute left-4 top-4 z-10 max-w-[calc(100%-22rem)]">
        <LiveMetricsOverlay />
      </div>

      {/* Right Interactive 3D Object Inspector */}
      <div className="pointer-events-none absolute right-4 top-4 z-20">
        <ObjectInspectorPanel />
      </div>

      {/* Bottom Simulation Control Toolbar */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 flex w-[calc(100%-2rem)] max-w-6xl -translate-x-1/2 justify-center">
        <SimulationToolbar />
      </div>

      {/* Hint Pill */}
      <div className="pointer-events-none absolute bottom-20 left-4 z-10 hidden rounded-lg border border-navy-800 bg-navy-900/75 px-2.5 py-1 text-[11px] text-slate-400 backdrop-blur lg:block">
        Click any 3D machine, scanner, truck, box, or storage zone to inspect live properties
      </div>
    </main>
  );
};
