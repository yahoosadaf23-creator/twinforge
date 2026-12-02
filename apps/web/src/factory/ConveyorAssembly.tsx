import React from 'react';
import { Text } from '@react-three/drei';
import { useFactoryStore } from '../store/useFactoryStore';
import {
  BOX_GENERATOR_POS,
  CONVEYOR_GEOMETRY,
  LOADER_POS,
  REJECTION_AREA_POS,
  STAGING_DOCK_POS,
  conveyorProgressToX,
} from '../store/factoryLayout';
import { BOX_COLOR_HEX } from '../services/seededRng';

export const ConveyorAssembly: React.FC = () => {
  const conveyor = useFactoryStore((s) => s.conveyor);
  const scanner = useFactoryStore((s) => s.scanner);
  const loader = useFactoryStore((s) => s.loader);
  const selectedEntity = useFactoryStore((s) => s.selectedEntity);
  const selectEntity = useFactoryStore((s) => s.selectEntity);

  const centerX = (CONVEYOR_GEOMETRY.startX + CONVEYOR_GEOMETRY.endX) / 2;
  const scannerX = conveyorProgressToX(CONVEYOR_GEOMETRY.scannerProgress);

  const isConveyorSelected = selectedEntity?.kind === 'CONVEYOR';
  const isScannerSelected = selectedEntity?.kind === 'SCANNER';
  const isLoaderSelected = selectedEntity?.kind === 'LOADER';

  const scanColor =
    scanner.lastDetectedColor && scanner.lastDetectedColor !== 'UNKNOWN'
      ? BOX_COLOR_HEX[scanner.lastDetectedColor]
      : scanner.lastDetectedColor === 'UNKNOWN'
      ? '#ef4444'
      : '#06b6d4';

  const statusColor = (status: string) =>
    status === 'RUNNING' ? '#22c55e' : status === 'FAULT' ? '#ef4444' : '#eab308';

  // 14 animated belt slats moving smoothly with conveyor.beltOffset
  const slatCount = 14;
  const slats = Array.from({ length: slatCount }, (_, i) => {
    const raw = (i + conveyor.beltOffset) / slatCount;
    return CONVEYOR_GEOMETRY.startX + raw * CONVEYOR_GEOMETRY.length;
  });

  // Support leg X positions
  const legs = [-11.5, -7.5, -3.5, 0.5];

  return (
    <group>
      {/* 1. Box Generation & Dispenser Station */}
      <group position={[BOX_GENERATOR_POS.x, 0, BOX_GENERATOR_POS.z]}>
        <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.1, 2.7, 2.2]} />
          <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.4} />
        </mesh>
        {/* Top Hopper */}
        <mesh position={[0, 3.0, 0]} castShadow>
          <cylinderGeometry args={[0.9, 1.2, 0.8, 4]} />
          <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
        </mesh>
        {/* Dispenser Output Chute */}
        <mesh position={[1.15, 1.45, 0]}>
          <boxGeometry args={[0.5, 0.9, 1.25]} />
          <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.3} />
        </mesh>
        {/* Status Beacon */}
        <mesh position={[0, 3.55, 0]}>
          <cylinderGeometry args={[0.16, 0.16, 0.3, 16]} />
          <meshStandardMaterial
            color={statusColor(conveyor.status)}
            emissive={statusColor(conveyor.status)}
            emissiveIntensity={1.6}
          />
        </mesh>
        <Text
          position={[0, 2.35, 1.15]}
          fontSize={0.28}
          color="#f8fafc"
          anchorX="center"
          anchorY="middle"
        >
          BOX GEN
        </Text>
      </group>

      {/* 2. Moving Conveyor Belt (Clickable) */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          selectEntity({ kind: 'CONVEYOR', id: conveyor.id });
        }}
      >
        {/* Side Rails */}
        {[-0.82, 0.82].map((zOffset, idx) => (
          <mesh
            key={`rail-${idx}`}
            position={[centerX, CONVEYOR_GEOMETRY.beltY + 0.08, CONVEYOR_GEOMETRY.z + zOffset]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[CONVEYOR_GEOMETRY.length, 0.28, 0.12]} />
            <meshStandardMaterial
              color={isConveyorSelected ? '#06b6d4' : '#475569'}
              metalness={0.75}
              roughness={0.3}
            />
          </mesh>
        ))}

        {/* Belt Bed */}
        <mesh
          position={[centerX, CONVEYOR_GEOMETRY.beltY - 0.04, CONVEYOR_GEOMETRY.z]}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[CONVEYOR_GEOMETRY.length, 0.14, CONVEYOR_GEOMETRY.width]} />
          <meshStandardMaterial color="#111827" roughness={0.85} metalness={0.2} />
        </mesh>

        {/* Animated Belt Slats */}
        {slats.map((xPos, idx) => (
          <mesh
            key={`slat-${idx}`}
            position={[xPos, CONVEYOR_GEOMETRY.beltY + 0.04, CONVEYOR_GEOMETRY.z]}
          >
            <boxGeometry args={[0.14, 0.03, CONVEYOR_GEOMETRY.width - 0.12]} />
            <meshStandardMaterial
              color={conveyor.status === 'RUNNING' ? '#334155' : '#1e293b'}
              roughness={0.6}
              metalness={0.4}
            />
          </mesh>
        ))}

        {/* Support Legs */}
        {legs.map((x) => (
          <group key={`leg-${x}`} position={[x, 0.48, CONVEYOR_GEOMETRY.z]}>
            <mesh position={[0, 0, -0.7]} castShadow>
              <boxGeometry args={[0.16, 0.96, 0.16]} />
              <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0, 0.7]} castShadow>
              <boxGeometry args={[0.16, 0.96, 0.16]} />
              <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.4} />
            </mesh>
          </group>
        ))}

        {/* Drive Motor Housing */}
        <mesh
          position={[centerX + 3.2, CONVEYOR_GEOMETRY.beltY - 0.25, CONVEYOR_GEOMETRY.z + 1.1]}
          castShadow
        >
          <cylinderGeometry args={[0.28, 0.28, 0.6, 16]} />
          <meshStandardMaterial
            color="#ff9900"
            emissive={conveyor.status === 'RUNNING' ? '#f97316' : '#000000'}
            emissiveIntensity={0.25}
            metalness={0.6}
            roughness={0.35}
          />
        </mesh>
      </group>

      {/* 3. Colour Detection Scanner Gantry (Clickable) */}
      <group
        position={[scannerX, 0, CONVEYOR_GEOMETRY.z]}
        onClick={(e) => {
          e.stopPropagation();
          selectEntity({ kind: 'SCANNER', id: scanner.id });
        }}
      >
        {/* Left & Right Pillars */}
        {[-1.05, 1.05].map((zOff, i) => (
          <mesh key={`pillar-${i}`} position={[0, 1.35, zOff]} castShadow>
            <boxGeometry args={[0.28, 2.7, 0.28]} />
            <meshStandardMaterial
              color={isScannerSelected ? '#06b6d4' : '#334155'}
              metalness={0.75}
              roughness={0.3}
            />
          </mesh>
        ))}
        {/* Top Scanner Hood */}
        <mesh position={[0, 2.7, 0]} castShadow>
          <boxGeometry args={[0.9, 0.48, 2.4]} />
          <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.35} />
        </mesh>
        {/* Optical Sensor Status Strip */}
        <mesh position={[0, 2.7, 1.22]}>
          <boxGeometry args={[0.65, 0.18, 0.05]} />
          <meshStandardMaterial
            color={scanColor}
            emissive={scanColor}
            emissiveIntensity={scanner.status === 'RUNNING' ? 1.5 : 0.2}
          />
        </mesh>
        {/* Laser Curtain Plane */}
        {scanner.status === 'RUNNING' && (
          <mesh position={[0, 1.85, 0]}>
            <planeGeometry args={[0.04, 1.35]} />
            <meshBasicMaterial
              color={scanColor}
              transparent
              opacity={0.22 + scanner.activeScanFlash * 0.65}
              side={2}
            />
          </mesh>
        )}
        <Text
          position={[0, 3.18, 0]}
          fontSize={0.25}
          color="#06b6d4"
          anchorX="center"
          anchorY="middle"
        >
          RGB SCANNER
        </Text>
      </group>

      {/* Rejection Bin next to Scanner */}
      <group position={[REJECTION_AREA_POS.x, 0, REJECTION_AREA_POS.z]}>
        <mesh position={[0, 0.18, 0]} receiveShadow>
          <boxGeometry args={[2.6, 0.36, 2.0]} />
          <meshStandardMaterial color="#2a1215" roughness={0.8} metalness={0.3} />
        </mesh>
        <Text position={[0, 0.45, 1.1]} fontSize={0.24} color="#ef4444" anchorX="center">
          REJECT BAY
        </Text>
      </group>

      {/* 4. Automated Loading Mechanism & Staging Dock (Clickable) */}
      <group
        position={[LOADER_POS.x, 0, LOADER_POS.z]}
        onClick={(e) => {
          e.stopPropagation();
          selectEntity({ kind: 'LOADER', id: loader.id });
        }}
      >
        {/* Pedestal Base */}
        <mesh position={[0, 0.65, -1.25]} castShadow>
          <cylinderGeometry args={[0.42, 0.52, 1.3, 16]} />
          <meshStandardMaterial
            color={isLoaderSelected ? '#06b6d4' : '#334155'}
            metalness={0.75}
            roughness={0.35}
          />
        </mesh>
        {/* Articulated Transfer Arm (extends along +X/+Z based on loader.armExtension) */}
        <group position={[loader.armExtension * 0.9, 1.35, loader.armExtension * 0.55]}>
          <mesh castShadow>
            <boxGeometry args={[1.45, 0.24, 0.32]} />
            <meshStandardMaterial color="#ff9900" metalness={0.6} roughness={0.3} />
          </mesh>
          {/* Gripper Head */}
          <mesh position={[0.65, -0.2, 0]} castShadow>
            <boxGeometry args={[0.32, 0.34, 0.65]} />
            <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.25} />
          </mesh>
        </group>
      </group>

      {/* Staging Buffer Platform */}
      <group position={[STAGING_DOCK_POS.x + 0.7, 0, STAGING_DOCK_POS.z]}>
        <mesh position={[0, 0.12, 0]} receiveShadow>
          <boxGeometry args={[2.8, 0.24, 2.6]} />
          <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.5} />
        </mesh>
        <Text position={[0, 0.26, 1.45]} fontSize={0.24} color="#eab308" anchorX="center">
          STAGING DOCK
        </Text>
      </group>
    </group>
  );
};
