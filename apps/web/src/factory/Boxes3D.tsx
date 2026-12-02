import React from 'react';
import { useFactoryStore } from '../store/useFactoryStore';
import { BOX_COLOR_HEX } from '../services/seededRng';

export const Boxes3D: React.FC = () => {
  const boxes = useFactoryStore((s) => s.boxes);
  const truckRotY = useFactoryStore((s) => s.truck.rotationY);
  const selectedEntity = useFactoryStore((s) => s.selectedEntity);
  const selectEntity = useFactoryStore((s) => s.selectEntity);

  return (
    <group>
      {boxes.map((box) => {
        const hex = BOX_COLOR_HEX[box.trueColor];
        const isSelected = selectedEntity?.kind === 'BOX' && selectedEntity.id === box.id;
        const isRescanning = box.status === 'RESCANNING';
        const isRejected = box.status === 'REJECTED';
        const rotY = box.status === 'IN_TRANSIT' || box.status === 'LOADED' ? truckRotY : 0;

        return (
          <group
            key={box.id}
            position={[box.position.x, box.position.y, box.position.z]}
            rotation={[0, rotY, 0]}
            onClick={(e) => {
              e.stopPropagation();
              selectEntity({ kind: 'BOX', id: box.id });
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
      })}
    </group>
  );
};
