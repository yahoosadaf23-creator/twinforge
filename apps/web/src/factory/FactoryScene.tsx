import React, { Component, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useFactoryStore } from '../store/useFactoryStore';
import { WarehouseBuilding } from './WarehouseBuilding';
import { ConveyorAssembly } from './ConveyorAssembly';
import { AutonomousTruck3D } from './AutonomousTruck3D';
import { StorageZones3D } from './StorageZones3D';
import { SupportStations3D } from './SupportStations3D';
import { Boxes3D } from './Boxes3D';
import { Obstacles3D } from './Obstacles3D';
import { CameraRig } from './CameraRig';

const SimulationLoop: React.FC = () => {
  const stepSimulation = useFactoryStore((s) => s.stepSimulation);

  useFrame((_, delta) => {
    stepSimulation(delta);
  });

  return null;
};

interface CanvasBoundaryState {
  hasError: boolean;
  message: string;
}

class CanvasErrorBoundary extends Component<{ children: ReactNode }, CanvasBoundaryState> {
  state: CanvasBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): CanvasBoundaryState {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-navy-950 p-6 text-center">
          <div className="max-w-md rounded-xl border border-telemetry-red/40 bg-navy-900 p-6">
            <h2 className="text-lg font-semibold text-telemetry-red">3D Renderer Unavailable</h2>
            <p className="mt-2 text-sm text-slate-300">
              WebGL context could not be initialized: {this.state.message}
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const FactoryScene: React.FC = () => {
  const selectEntity = useFactoryStore((s) => s.selectEntity);

  return (
    <CanvasErrorBoundary>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [-18, 19, 25], fov: 46, near: 0.2, far: 160 }}
        className="h-full w-full bg-[#060c18]"
      >
        <color attach="background" args={['#060c18']} />
        <fog attach="fog" args={['#060c18', 48, 95]} />

        {/* Industrial Warehouse Lighting */}
        <ambientLight intensity={0.48} color="#cbd5e1" />
        <hemisphereLight args={['#bae6fd', '#0f172a', 0.45]} />
        <directionalLight
          position={[18, 28, 16]}
          intensity={1.35}
          color="#f8fafc"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-26}
          shadow-camera-right={26}
          shadow-camera-top={22}
          shadow-camera-bottom={-22}
          shadow-camera-near={2}
          shadow-camera-far={75}
        />
        <pointLight position={[-6, 7, -8]} intensity={1.1} distance={22} color="#e0f2fe" />
        <pointLight position={[12, 7, 0]} intensity={1.0} distance={24} color="#e0f2fe" />

        <SimulationLoop />
        <CameraRig />

        <WarehouseBuilding onFloorClick={() => selectEntity(null)} />
        <ConveyorAssembly />
        <AutonomousTruck3D />
        <StorageZones3D />
        <SupportStations3D />
        <Obstacles3D />
        <Boxes3D />
      </Canvas>
    </CanvasErrorBoundary>
  );
};
