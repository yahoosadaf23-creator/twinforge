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
        <div className="flex h-full w-full items-center justify-center bg-[#F4F7FB] p-6 text-center">
          <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-[#DC2626]">3D Renderer Unavailable</h2>
            <p className="mt-2 text-sm text-[#64748B]">
              WebGL context could not be initialized: {this.state.message}
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const SimulationLoop: React.FC = () => {
  const stepSimulation = useFactoryStore((s) => s.stepSimulation);
  const dataSourceMode = useFactoryStore((s) => s.dataSourceMode);
  const runState = useFactoryStore((s) => s.runState);

  useFrame((_, delta) => {
    if (dataSourceMode === 'LOCAL_MOCK' && runState === 'RUNNING') {
      stepSimulation(Math.min(delta, 0.1));
    }
  });

  return null;
};

export const FactoryScene: React.FC = () => {
  const selectEntity = useFactoryStore((s) => s.selectEntity);

  return (
    <CanvasErrorBoundary>
      <Canvas
        shadows
        dpr={[1, 1.75]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ position: [-23, 24, 31], fov: 44, near: 0.2, far: 180 }}
        className="h-full w-full bg-[#E8EFF7]"
      >
        <SimulationLoop />
        <color attach="background" args={['#E8EFF7']} />
        <fog attach="fog" args={['#E8EFF7', 70, 145]} />

        {/* Bright Industrial Daylight Lighting */}
        <ambientLight intensity={0.78} color="#ffffff" />
        <hemisphereLight args={['#ffffff', '#cbd5e1', 0.65]} />
        <directionalLight
          position={[20, 32, 18]}
          intensity={1.55}
          color="#fffbeb"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-camera-left={-26}
          shadow-camera-right={26}
          shadow-camera-top={22}
          shadow-camera-bottom={-22}
          shadow-camera-near={2}
          shadow-camera-far={85}
        />
        <directionalLight position={[-22, 18, -14]} intensity={0.45} color="#e0f2fe" />
        <pointLight position={[-6, 8, -8]} intensity={0.9} distance={26} color="#ffffff" />
        <pointLight position={[12, 8, 2]} intensity={0.9} distance={26} color="#ffffff" />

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
