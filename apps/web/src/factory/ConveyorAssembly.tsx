import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Label3D as Text } from './Label3D';
import type * as THREE from 'three';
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
      ? '#DC2626'
      : '#2563EB';

  const statusColor = (status: string) =>
    status === 'RUNNING' ? '#16A34A' : status === 'FAULT' ? '#DC2626' : '#F59E0B';

  const slatCount = 14;
  const slatRefs = useRef<Array<THREE.Mesh | null>>([]);
  const visualBeltOffsetRef = useRef(conveyor.beltOffset);

  useFrame((_, rawDelta) => {
    const state = useFactoryStore.getState();
    if (state.runState === 'RUNNING' && state.conveyor.status === 'RUNNING') {
      const dt = Math.min(rawDelta, 0.1);
      const step = (state.conveyor.speedMetersPerSec * state.speedMultiplier * dt) / (CONVEYOR_GEOMETRY.length / slatCount);
      visualBeltOffsetRef.current = (visualBeltOffsetRef.current + step) % 1;
    } else {
      visualBeltOffsetRef.current = state.conveyor.beltOffset;
    }

    for (let i = 0; i < slatCount; i++) {
      const mesh = slatRefs.current[i];
      if (!mesh) continue;
      const raw = (i + visualBeltOffsetRef.current) / slatCount;
      mesh.position.set(
        CONVEYOR_GEOMETRY.startX + raw * CONVEYOR_GEOMETRY.length,
        CONVEYOR_GEOMETRY.beltY + 0.04,
        CONVEYOR_GEOMETRY.z
      );
    }
  });

  const slatIndices = Array.from({ length: slatCount }, (_, i) => i);

  const legs = [-11.5, -7.5, -3.5, 0.5];

  return (
    <group>
      {/* 1. Box Generation & Dispenser Station */}
      <group position={[BOX_GENERATOR_POS.x, 0, BOX_GENERATOR_POS.z]}>
        <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.1, 2.7, 2.2]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.45} roughness={0.35} />
        </mesh>
        {/* Top Hopper */}
        <mesh position={[0, 3.0, 0]} castShadow>
          <cylinderGeometry args={[0.9, 1.2, 0.8, 4]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.3} />
        </mesh>
        {/* Dispenser Output Chute */}
        <mesh position={[1.15, 1.45, 0]} castShadow>
          <boxGeometry args={[0.5, 0.9, 1.25]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
        </mesh>
        {/* Status Beacon */}
        <mesh position={[0, 3.55, 0]}>
          <cylinderGeometry args={[0.16, 0.16, 0.3, 16]} />
          <meshStandardMaterial
            color={statusColor(conveyor.status)}
            emissive={statusColor(conveyor.status)}
            emissiveIntensity={1.4}
          />
        </mesh>
        <Text
          position={[0, 2.35, 1.15]}
          fontSize={0.28}
          color="#172B4D"
          anchorX="center"
          anchorY="middle"
        >
          BOX GEN
        </Text>
      </group>

      {/* 2. Moving Conveyor Belt (Metallic Frame + Dark Belt + Slats) */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          selectEntity({ kind: 'CONVEYOR', id: conveyor.id });
        }}
      >
        {/* Brushed Steel Side Rails */}
        {[-0.82, 0.82].map((zOffset, idx) => (
          <mesh
            key={`rail-${idx}`}
            position={[centerX, CONVEYOR_GEOMETRY.beltY + 0.08, CONVEYOR_GEOMETRY.z + zOffset]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[CONVEYOR_GEOMETRY.length, 0.28, 0.12]} />
            <meshStandardMaterial
              color={isConveyorSelected ? '#2563EB' : '#94A3B8'}
              metalness={0.82}
              roughness={0.25}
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
          <meshStandardMaterial color="#334155" roughness={0.65} metalness={0.35} />
        </mesh>

        {/* Animated Metallic Belt Slats (position owned by useFrame) */}
        {slatIndices.map((idx) => (
          <mesh
            key={`slat-${idx}`}
            ref={(el) => {
              slatRefs.current[idx] = el;
            }}
          >
            <boxGeometry args={[0.14, 0.03, CONVEYOR_GEOMETRY.width - 0.12]} />
            <meshStandardMaterial
              color={conveyor.status === 'RUNNING' ? '#94A3B8' : '#64748B'}
              roughness={0.35}
              metalness={0.75}
            />
          </mesh>
        ))}

        {/* Steel Support Legs */}
        {legs.map((x) => (
          <group key={`leg-${x}`} position={[x, 0.48, CONVEYOR_GEOMETRY.z]}>
            <mesh position={[0, 0, -0.7]} castShadow>
              <boxGeometry args={[0.16, 0.96, 0.16]} />
              <meshStandardMaterial color="#64748B" metalness={0.75} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0, 0.7]} castShadow>
              <boxGeometry args={[0.16, 0.96, 0.16]} />
              <meshStandardMaterial color="#64748B" metalness={0.75} roughness={0.35} />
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
            color="#F59E0B"
            emissive={conveyor.status === 'RUNNING' ? '#F59E0B' : '#000000'}
            emissiveIntensity={0.2}
            metalness={0.65}
            roughness={0.3}
          />
        </mesh>
      </group>

      {/* 3. Colour Detection Scanner Gantry */}
      <group
        position={[scannerX, 0, CONVEYOR_GEOMETRY.z]}
        onClick={(e) => {
          e.stopPropagation();
          selectEntity({ kind: 'SCANNER', id: scanner.id });
        }}
      >
        {[-1.05, 1.05].map((zOff, i) => (
          <mesh key={`pillar-${i}`} position={[0, 1.35, zOff]} castShadow>
            <boxGeometry args={[0.28, 2.7, 0.28]} />
            <meshStandardMaterial
              color={isScannerSelected ? '#2563EB' : '#64748B'}
              metalness={0.8}
              roughness={0.28}
            />
          </mesh>
        ))}
        <mesh position={[0, 2.7, 0]} castShadow>
          <boxGeometry args={[0.9, 0.48, 2.4]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.55} roughness={0.3} />
        </mesh>
        <mesh position={[0, 2.7, 1.22]}>
          <boxGeometry args={[0.65, 0.18, 0.05]} />
          <meshStandardMaterial
            color={scanColor}
            emissive={scanColor}
            emissiveIntensity={scanner.status === 'RUNNING' ? 1.4 : 0.2}
          />
        </mesh>
        {scanner.status === 'RUNNING' && (
          <mesh position={[0, 1.85, 0]}>
            <planeGeometry args={[0.04, 1.35]} />
            <meshBasicMaterial
              color={scanColor}
              transparent
              opacity={0.28 + scanner.activeScanFlash * 0.65}
              side={2}
            />
          </mesh>
        )}
        <Text
          position={[0, 3.22, 0]}
          fontSize={0.26}
          color="#172B4D"
          anchorX="center"
          anchorY="middle"
        >
          RGB SCANNER
        </Text>
      </group>

      {/* Rejection Bin next to Scanner */}
      <group position={[REJECTION_AREA_POS.x, 0, REJECTION_AREA_POS.z]}>
        <mesh position={[0, 0.18, 0]} receiveShadow castShadow>
          <boxGeometry args={[2.6, 0.36, 2.0]} />
          <meshStandardMaterial color="#FEE2E2" roughness={0.75} metalness={0.15} />
        </mesh>
        <Text position={[0, 0.48, 1.12]} fontSize={0.25} color="#DC2626" anchorX="center">
          REJECT BAY
        </Text>
      </group>

      {/* 4. Automated Loading Mechanism & Staging Dock */}
      <group
        position={[LOADER_POS.x, 0, LOADER_POS.z]}
        onClick={(e) => {
          e.stopPropagation();
          selectEntity({ kind: 'LOADER', id: loader.id });
        }}
      >
        <mesh position={[0, 0.65, -1.25]} castShadow>
          <cylinderGeometry args={[0.42, 0.52, 1.3, 16]} />
          <meshStandardMaterial
            color={isLoaderSelected ? '#2563EB' : '#64748B'}
            metalness={0.75}
            roughness={0.3}
          />
        </mesh>
        <group position={[loader.armExtension * 0.9, 1.35, loader.armExtension * 0.55]}>
          <mesh castShadow>
            <boxGeometry args={[1.45, 0.24, 0.32]} />
            <meshStandardMaterial color="#F59E0B" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0.65, -0.2, 0]} castShadow>
            <boxGeometry args={[0.32, 0.34, 0.65]} />
            <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.25} />
          </mesh>
        </group>
      </group>

      {/* Staging Buffer Platform */}
      <group position={[STAGING_DOCK_POS.x + 0.7, 0, STAGING_DOCK_POS.z]}>
        <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
          <boxGeometry args={[2.8, 0.24, 2.6]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.4} roughness={0.45} />
        </mesh>
        <Text position={[0, 0.32, 1.48]} fontSize={0.25} color="#B45309" anchorX="center">
          STAGING DOCK
        </Text>
      </group>
    </group>
  );
};
