import React from 'react';
import { Text } from '@react-three/drei';
import { useFactoryStore } from '../store/useFactoryStore';

export const Obstacles3D: React.FC = () => {
  const obstacles = useFactoryStore((s) => s.obstacles);

  return (
    <group>
      {obstacles
        .filter((obs) => obs.active)
        .map((obs) => (
          <group key={obs.id} position={[obs.position.x, 0, obs.position.z]}>
            {/* Hazard Floor Pad */}
            <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[2.2, 2.2]} />
              <meshStandardMaterial
                color="#eab308"
                emissive="#ca8a04"
                emissiveIntensity={0.35}
                transparent
                opacity={0.45}
              />
            </mesh>
            {/* Industrial Barrier Crate */}
            <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.65, 1.1, 0.75]} />
              <meshStandardMaterial color="#eab308" roughness={0.5} metalness={0.3} />
            </mesh>
            {/* Dark Hazard Stripe */}
            <mesh position={[0, 0.55, 0]}>
              <boxGeometry args={[1.68, 0.28, 0.78]} />
              <meshStandardMaterial color="#0f172a" roughness={0.6} />
            </mesh>
            {/* Warning Beacon */}
            <mesh position={[0, 1.25, 0]}>
              <cylinderGeometry args={[0.14, 0.14, 0.26, 14]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.6} />
            </mesh>
            <Text position={[0, 1.72, 0]} fontSize={0.28} color="#fde047" anchorX="center">
              BLOCKED AISLE
            </Text>
          </group>
        ))}
    </group>
  );
};
