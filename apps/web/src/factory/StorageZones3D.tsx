import React from 'react';
import { Text } from '@react-three/drei';
import { useFactoryStore } from '../store/useFactoryStore';
import { STORAGE_ZONE_CONFIG } from '../store/factoryLayout';
import { BOX_COLOR_HEX } from '../services/seededRng';

export const StorageZones3D: React.FC = () => {
  const zones = useFactoryStore((s) => s.zones);
  const selectedEntity = useFactoryStore((s) => s.selectedEntity);
  const selectEntity = useFactoryStore((s) => s.selectEntity);

  return (
    <group>
      {STORAGE_ZONE_CONFIG.map((cfg) => {
        const zone = zones[cfg.id];
        const hex = BOX_COLOR_HEX[cfg.color];
        const isSelected =
          selectedEntity?.kind === 'STORAGE_ZONE' && selectedEntity.id === cfg.id;
        const fillRatio = zone.capacity > 0 ? zone.boxCount / zone.capacity : 0;

        return (
          <group
            key={cfg.id}
            position={[cfg.position.x, 0, cfg.position.z]}
            onClick={(e) => {
              e.stopPropagation();
              selectEntity({ kind: 'STORAGE_ZONE', id: cfg.id });
            }}
          >
            {/* Floor Zone Pad */}
            <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[5.4, 5.2]} />
              <meshStandardMaterial
                color={isSelected ? '#1e3a5f' : '#0f172a'}
                roughness={0.85}
                metalness={0.2}
              />
            </mesh>

            {/* Colour-Coded Perimeter Stripes */}
            {[
              [0, 0.02, -2.55, 5.4, 0.02, 0.14],
              [0, 0.02, 2.55, 5.4, 0.02, 0.14],
              [-2.65, 0.02, 0, 0.14, 0.02, 5.2],
              [2.65, 0.02, 0, 0.14, 0.02, 5.2],
            ].map(([x, y, z, w, h, d], idx) => (
              <mesh key={idx} position={[x, y, z]}>
                <boxGeometry args={[w, h, d]} />
                <meshStandardMaterial
                  color={hex}
                  emissive={hex}
                  emissiveIntensity={isSelected ? 1.1 : 0.45}
                />
              </mesh>
            ))}

            {/* Industrial Pallet Rack Frame */}
            <group position={[1.45, 0, 0]}>
              {[-2.1, 2.1].map((zOff, i) => (
                <mesh key={`upright-${i}`} position={[0, 1.8, zOff]} castShadow>
                  <boxGeometry args={[0.2, 3.6, 0.2]} />
                  <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
                </mesh>
              ))}
              {[1.2, 2.4, 3.4].map((yPos, i) => (
                <mesh key={`shelf-${i}`} position={[0, yPos, 0]} castShadow receiveShadow>
                  <boxGeometry args={[1.6, 0.12, 4.4]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.45} />
                </mesh>
              ))}
              {/* Zone Beacon Pillar */}
              <mesh position={[0, 3.9, 2.1]}>
                <cylinderGeometry args={[0.14, 0.14, 0.35, 16]} />
                <meshStandardMaterial color={hex} emissive={hex} emissiveIntensity={1.5} />
              </mesh>
            </group>

            {/* Capacity Indicator Bar */}
            <mesh position={[-2.35, 0.08, 0]}>
              <boxGeometry args={[0.18, 0.12, 4.2 * Math.max(0.04, fillRatio)]} />
              <meshStandardMaterial color={hex} emissive={hex} emissiveIntensity={0.8} />
            </mesh>

            {/* Zone Overhead Sign */}
            <Text
              position={[0, 3.95, 0]}
              fontSize={0.42}
              color={hex}
              anchorX="center"
              anchorY="middle"
            >
              {`${cfg.color} ZONE (${zone.boxCount}/${zone.capacity})`}
            </Text>
          </group>
        );
      })}
    </group>
  );
};
