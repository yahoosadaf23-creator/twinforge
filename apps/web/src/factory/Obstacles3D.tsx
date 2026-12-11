import React from 'react';
import { Label3D as Text } from './Label3D';
import { useFactoryStore } from '../store/useFactoryStore';

export const Obstacles3D: React.FC = () => {
  const obstacles = useFactoryStore((s) => s.obstacles);

  return (
    <group>
      {obstacles
        .filter((obs) => obs.active)
        .map((obs) => (
          <group key={obs.id} position={[obs.position.x, 0, obs.position.z]}>
            <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[2.2, 2.2]} />
              <meshStandardMaterial
                color="#FEF3C7"
                emissive="#F59E0B"
                emissiveIntensity={0.2}
                transparent
                opacity={0.75}
              />
            </mesh>
            <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.65, 1.1, 0.75]} />
              <meshStandardMaterial color="#F59E0B" roughness={0.45} metalness={0.25} />
            </mesh>
            <mesh position={[0, 0.55, 0]}>
              <boxGeometry args={[1.68, 0.28, 0.78]} />
              <meshStandardMaterial color="#172B4D" roughness={0.55} />
            </mesh>
            <mesh position={[0, 1.25, 0]}>
              <cylinderGeometry args={[0.14, 0.14, 0.26, 14]} />
              <meshStandardMaterial color="#DC2626" emissive="#EF4444" emissiveIntensity={1.4} />
            </mesh>
            <Text position={[0, 1.72, 0]} fontSize={0.28} color="#B45309" anchorX="center">
              BLOCKED AISLE
            </Text>
          </group>
        ))}
    </group>
  );
};
