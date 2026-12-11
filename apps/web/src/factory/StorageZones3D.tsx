import React from 'react';
import { Label3D as Text } from './Label3D';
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
            {/* Light Industrial Bay Pad */}
            <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[5.4, 5.2]} />
              <meshStandardMaterial
                color={isSelected ? '#DBEAFE' : '#F8FAFC'}
                roughness={0.8}
                metalness={0.1}
              />
            </mesh>

            {/* Colour-Coded Perimeter Stripes */}
            {[
              [0, 0.025, -2.55, 5.4, 0.03, 0.16],
              [0, 0.025, 2.55, 5.4, 0.03, 0.16],
              [-2.65, 0.025, 0, 0.16, 0.03, 5.2],
              [2.65, 0.025, 0, 0.16, 0.03, 5.2],
            ].map(([x, y, z, w, h, d], idx) => (
              <mesh key={idx} position={[x, y, z]}>
                <boxGeometry args={[w, h, d]} />
                <meshStandardMaterial
                  color={hex}
                  emissive={hex}
                  emissiveIntensity={isSelected ? 0.65 : 0.25}
                />
              </mesh>
            ))}

            {/* Galvanized Steel Pallet Rack Frame */}
            <group position={[1.45, 0, 0]}>
              {[-2.1, 2.1].map((zOff, i) => (
                <mesh key={`upright-${i}`} position={[0, 1.8, zOff]} castShadow>
                  <boxGeometry args={[0.2, 3.6, 0.2]} />
                  <meshStandardMaterial color="#64748B" metalness={0.75} roughness={0.3} />
                </mesh>
              ))}
              {[1.2, 2.4, 3.4].map((yPos, i) => (
                <mesh key={`shelf-${i}`} position={[0, yPos, 0]} castShadow receiveShadow>
                  <boxGeometry args={[1.6, 0.12, 4.4]} />
                  <meshStandardMaterial color="#CBD5E1" metalness={0.65} roughness={0.35} />
                </mesh>
              ))}
              {/* Zone Beacon Pillar */}
              <mesh position={[0, 3.9, 2.1]}>
                <cylinderGeometry args={[0.15, 0.15, 0.35, 16]} />
                <meshStandardMaterial color={hex} emissive={hex} emissiveIntensity={1.1} />
              </mesh>
            </group>

            {/* Capacity Indicator Bar */}
            <mesh position={[-2.35, 0.08, 0]}>
              <boxGeometry args={[0.18, 0.12, 4.2 * Math.max(0.04, fillRatio)]} />
              <meshStandardMaterial color={hex} emissive={hex} emissiveIntensity={0.4} />
            </mesh>

            {/* Zone Overhead Sign */}
            <Text
              position={[0, 4.1, 0]}
              fontSize={0.42}
              color="#172B4D"
              outlineWidth={0.035}
              outlineColor="#FFFFFF"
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
