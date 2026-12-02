import React from 'react';
import { Line, Text } from '@react-three/drei';
import { useFactoryStore } from '../store/useFactoryStore';

export const AutonomousTruck3D: React.FC = () => {
  const truck = useFactoryStore((s) => s.truck);
  const selectedEntity = useFactoryStore((s) => s.selectedEntity);
  const selectEntity = useFactoryStore((s) => s.selectEntity);

  const isSelected = selectedEntity?.kind === 'TRUCK';
  const batteryColor =
    truck.batteryPct > 50 ? '#16A34A' : truck.batteryPct > 25 ? '#F59E0B' : '#DC2626';

  const routePoints = [
    [truck.position.x, 0.08, truck.position.z] as [number, number, number],
    ...truck.activeRoute.map((wp) => [wp.x, 0.08, wp.z] as [number, number, number]),
  ];

  const wheelOffsets: Array<[number, number, number]> = [
    [-0.95, 0.34, 1.05],
    [0.95, 0.34, 1.05],
    [-0.95, 0.34, -1.05],
    [0.95, 0.34, -1.05],
  ];

  return (
    <group>
      {/* Active Planned A* Path Visualization */}
      {truck.activeRoute.length > 0 && (
        <Line points={routePoints} color="#F59E0B" lineWidth={3.5} dashed dashSize={0.5} gapSize={0.25} />
      )}

      {/* High-Contrast AGV Truck Assembly */}
      <group
        position={[truck.position.x, 0, truck.position.z]}
        rotation={[0, truck.rotationY, 0]}
        onClick={(e) => {
          e.stopPropagation();
          selectEntity({ kind: 'TRUCK', id: truck.id });
        }}
      >
        {/* Primary Blue Lower Chassis */}
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.92, 0.48, 3.12]} />
          <meshStandardMaterial
            color={isSelected ? '#1D4ED8' : '#2563EB'}
            metalness={0.5}
            roughness={0.32}
          />
        </mesh>

        {/* Orange Industrial Safety Bumper */}
        <mesh position={[0, 0.42, 1.6]} castShadow>
          <boxGeometry args={[1.98, 0.24, 0.16]} />
          <meshStandardMaterial color="#F59E0B" metalness={0.35} roughness={0.35} />
        </mesh>

        {/* Crisp White Front Sensor Cab */}
        <mesh position={[0, 1.06, 0.92]} castShadow>
          <boxGeometry args={[1.74, 0.62, 1.05]} />
          <meshStandardMaterial color="#FFFFFF" metalness={0.25} roughness={0.28} />
        </mesh>

        {/* Cab Windshield Visor */}
        <mesh position={[0, 1.12, 1.46]}>
          <boxGeometry args={[1.42, 0.34, 0.04]} />
          <meshStandardMaterial color="#172B4D" emissive="#2563EB" emissiveIntensity={0.35} />
        </mesh>

        {/* LiDAR Navigation Dome */}
        <mesh position={[0, 1.48, 0.92]}>
          <cylinderGeometry args={[0.17, 0.21, 0.22, 16]} />
          <meshStandardMaterial
            color="#2563EB"
            emissive="#3B82F6"
            emissiveIntensity={truck.speed > 0 ? 1.4 : 0.45}
          />
        </mesh>

        {/* Rear Metallic Box-Carrying Cargo Bed */}
        <mesh position={[0, 0.85, -0.58]} castShadow receiveShadow>
          <boxGeometry args={[1.78, 0.14, 1.85]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.65} roughness={0.35} />
        </mesh>
        {/* Cargo Bed Guard Rails */}
        {[-0.86, 0.86].map((xOff, i) => (
          <mesh key={`bed-rail-${i}`} position={[xOff, 1.04, -0.58]} castShadow>
            <boxGeometry args={[0.08, 0.26, 1.85]} />
            <meshStandardMaterial color="#F59E0B" metalness={0.45} roughness={0.35} />
          </mesh>
        ))}

        {/* Side Battery Level Indicator Bar */}
        <mesh position={[0.98, 0.6, 0]}>
          <boxGeometry args={[0.04, 0.14, 1.4 * Math.max(0.08, truck.batteryPct / 100)]} />
          <meshStandardMaterial
            color={batteryColor}
            emissive={batteryColor}
            emissiveIntensity={1.0}
          />
        </mesh>

        {/* Dual Front Headlights */}
        {[-0.6, 0.6].map((xOff, i) => (
          <group key={`hl-${i}`} position={[xOff, 0.64, 1.59]}>
            <mesh>
              <boxGeometry args={[0.26, 0.14, 0.06]} />
              <meshStandardMaterial
                color={truck.headlightsOn ? '#FEF08A' : '#94A3B8'}
                emissive={truck.headlightsOn ? '#FDE047' : '#000000'}
                emissiveIntensity={truck.headlightsOn ? 1.8 : 0}
              />
            </mesh>
          </group>
        ))}
        {truck.headlightsOn && (
          <pointLight position={[0, 0.75, 2.2]} color="#FEF9C3" intensity={2.2} distance={7.5} />
        )}

        {/* Dual Rear Tail Lights */}
        {[-0.65, 0.65].map((xOff, i) => (
          <mesh key={`tl-${i}`} position={[xOff, 0.62, -1.58]}>
            <boxGeometry args={[0.24, 0.12, 0.05]} />
            <meshStandardMaterial color="#DC2626" emissive="#EF4444" emissiveIntensity={0.85} />
          </mesh>
        ))}

        {/* 4 Rotating Wheels */}
        {wheelOffsets.map((pos, idx) => (
          <group key={`wheel-${idx}`} position={pos} rotation={[truck.wheelRotation, 0, Math.PI / 2]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.34, 0.34, 0.26, 20]} />
              <meshStandardMaterial color="#1E293B" roughness={0.85} metalness={0.15} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.19, 0.19, 0.28, 12]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.85} roughness={0.2} />
            </mesh>
          </group>
        ))}

        {/* Floating Truck Label */}
        <Text
          position={[0, 2.02, 0]}
          fontSize={0.32}
          color="#172B4D"
          outlineWidth={0.03}
          outlineColor="#FFFFFF"
          anchorX="center"
          anchorY="middle"
        >
          {`${truck.name} (${Math.round(truck.batteryPct)}%)`}
        </Text>
      </group>
    </group>
  );
};
