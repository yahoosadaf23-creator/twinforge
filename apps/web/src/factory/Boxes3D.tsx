import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { BoxEntity } from '@twinforge/shared-types';
import { useFactoryStore } from '../store/useFactoryStore';
import { BOX_COLOR_HEX } from '../services/seededRng';

interface SmoothBoxMeshProps {
  boxId: string;
  trueColor: BoxEntity['trueColor'];
  isRescanning: boolean;
  isRejected: boolean;
  isSelected: boolean;
  onSelect: () => void;
}

const SmoothBoxMesh: React.FC<SmoothBoxMeshProps> = ({
  boxId,
  trueColor,
  isRescanning,
  isRejected,
  isSelected,
  onSelect,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const initializedRef = useRef(false);

  const hex = BOX_COLOR_HEX[trueColor];

  // Never pass position/rotation JSX props onto groupRef —
  // read latest target from Zustand inside useFrame so React re-renders never snap-back the lerp.
  useFrame((_, rawDelta) => {
    const grp = groupRef.current;
    if (!grp) return;

    const state = useFactoryStore.getState();
    const latestBox = state.boxes.find((b) => b.id === boxId);
    if (!latestBox) return;

    const targetRotY =
      latestBox.status === 'IN_TRANSIT' || latestBox.status === 'LOADED'
        ? state.truck.rotationY
        : 0;

    if (!initializedRef.current) {
      grp.position.set(latestBox.position.x, latestBox.position.y, latestBox.position.z);
      grp.rotation.y = targetRotY;
      initializedRef.current = true;
      return;
    }

    const alpha = 1 - Math.exp(-8.5 * Math.min(rawDelta, 0.1));
    grp.position.x = THREE.MathUtils.lerp(grp.position.x, latestBox.position.x, alpha);
    grp.position.y = THREE.MathUtils.lerp(grp.position.y, latestBox.position.y, alpha);
    grp.position.z = THREE.MathUtils.lerp(grp.position.z, latestBox.position.z, alpha);

    const rotDiff = Math.atan2(
      Math.sin(targetRotY - grp.rotation.y),
      Math.cos(targetRotY - grp.rotation.y)
    );
    grp.rotation.y += rotDiff * alpha;
  });

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Main Crate Body */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.62, 0.56, 0.62]} />
        <meshStandardMaterial
          color={hex}
          roughness={0.45}
          metalness={0.18}
          emissive={isSelected ? '#ffffff' : isRescanning ? '#eab308' : '#000000'}
          emissiveIntensity={isSelected ? 0.35 : isRescanning ? 0.4 : 0}
        />
      </mesh>
      {/* Top Label Strip */}
      <mesh position={[0, 0.29, 0]}>
        <boxGeometry args={[0.42, 0.02, 0.2]} />
        <meshStandardMaterial
          color={isRejected ? '#ef4444' : '#f8fafc'}
          emissive={isRejected ? '#ef4444' : '#000000'}
          emissiveIntensity={isRejected ? 0.8 : 0}
        />
      </mesh>
      {/* Selection Wireframe Outline */}
      {isSelected && (
        <mesh>
          <boxGeometry args={[0.7, 0.64, 0.7]} />
          <meshBasicMaterial color="#06b6d4" wireframe />
        </mesh>
      )}
    </group>
  );
};

export const Boxes3D: React.FC = () => {
  const boxes = useFactoryStore((s) => s.boxes);
  const selectedEntity = useFactoryStore((s) => s.selectedEntity);
  const selectEntity = useFactoryStore((s) => s.selectEntity);

  return (
    <group>
      {boxes.map((box) => (
        <SmoothBoxMesh
          key={box.id}
          boxId={box.id}
          trueColor={box.trueColor}
          isRescanning={box.status === 'RESCANNING'}
          isRejected={box.status === 'REJECTED'}
          isSelected={selectedEntity?.kind === 'BOX' && selectedEntity.id === box.id}
          onSelect={() => selectEntity({ kind: 'BOX', id: box.id })}
        />
      ))}
    </group>
  );
};
