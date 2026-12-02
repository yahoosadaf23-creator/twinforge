import React from 'react';
import { Line, Text } from '@react-three/drei';
import { useFactoryStore } from '../store/useFactoryStore';

export const AutonomousTruck3D: React.FC = () => {
  const truck = useFactoryStore((s) => s.truck);
  const selectedEntity = useFactoryStore((s) => s.selectedEntity);
  const selectEntity = useFactoryStore((s) => s.selectEntity);

  const isSelected = selectedEntity?.kind === 'TRUCK';
  const batteryColor =
    truck.batteryPct > 50 ? '#22c55e' : truck.batteryPct > 25 ? '#eab308' : '#ef4444';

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
      {/* Active Planned Path Visualization */}
      {truck.activeRoute.length > 0 && (
        <Line points={routePoints} color="#ff9900" lineWidth={3} dashed dashSize={0.5} gapSize={0.25} />
      )}

      {/* AGV Truck Assembly */}
      <group
        position={[truck.position.x, 0, truck.position.z]}
        rotation={[0, truck.rotationY, 0]}
        onClick={(e) => {
          e.stopPropagation();
          selectEntity({ kind: 'TRUCK', id: truck.id });
        }}
      >
        {/* Main Lower Chassis */}
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 0.48, 3.1]} />
          <meshStandardMaterial
            color={isSelected ? '#0891b2' : '#172554'}
            metalness={0.65}
            roughness={0.35}
          />
        </mesh>

        {/* AWS Orange Safety Bumper & Side Trim */}
        <mesh position={[0, 0.42, 1.58]} castShadow>
          <boxGeometry args={[1.96, 0.24, 0.16]} />
          <meshStandardMaterial color="#ff9900" metalness={0.4} roughness={0.4} />
        </mesh>

        {/* Front Sensor Cab */}
        <mesh position={[0, 1.06, 0.92]} castShadow>
          <boxGeometry args={[1.72, 0.62, 1.05]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>

        {/* Cab Windshield Visor */}
        <mesh position={[0, 1.12, 1.46]}>
          <boxGeometry args={[1.4, 0.34, 0.04]} />
          <meshStandardMaterial color="#06b6d4" emissive="#0891b2" emissiveIntensity={0.45} />
        </mesh>

        {/* LiDAR Navigation Dome */}
        <mesh position={[0, 1.48, 0.92]}>
          <cylinderGeometry args={[0.16, 0.2, 0.22, 16]} />
          <meshStandardMaterial
            color="#06b6d4"
            emissive="#06b6d4"
            emissiveIntensity={truck.speed > 0 ? 1.5 : 0.5}
          />
        </mesh>

        {/* Rear Box-Carrying Cargo Bed */}
        <mesh position={[0, 0.85, -0.58]} castShadow receiveShadow>
          <boxGeometry args={[1.78, 0.14, 1.85]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.5} />
        </mesh>
        {/* Cargo Bed Guard Rails */}
        {[-0.86, 0.86].map((xOff, i) => (
          <mesh key={`bed-rail-${i}`} position={[xOff, 1.04, -0.58]} castShadow>
            <boxGeometry args={[0.08, 0.26, 1.85]} />
            <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.4} />
          </mesh>
        ))}

        {/* Side Battery Level Indicator Bar */}
        <mesh position={[0.97, 0.6, 0]}>
          <boxGeometry args={[0.04, 0.14, 1.4 * Math.max(0.08, truck.batteryPct / 100)]} />
          <meshStandardMaterial
            color={batteryColor}
            emissive={batteryColor}
            emissiveIntensity={1.2}
          />
        </mesh>

        {/* Dual Front Headlights */}
        {[-0.6, 0.6].map((xOff, i) => (
          <group key={`hl-${i}`} position={[xOff, 0.64, 1.57]}>
            <mesh>
              <boxGeometry args={[0.26, 0.14, 0.06]} />
              <meshStandardMaterial
                color={truck.headlightsOn ? '#fef08a' : '#475569'}
                emissive={truck.headlightsOn ? '#fde047' : '#000000'}
                emissiveIntensity={truck.headlightsOn ? 2.2 : 0}
              />
            </mesh>
          </group>
        ))}
        {truck.headlightsOn && (
          <pointLight position={[0, 0.75, 2.2]} color="#fef9c3" intensity={3.2} distance={7.5} />
        )}

        {/* Dual Rear Tail Lights */}
        {[-0.65, 0.65].map((xOff, i) => (
          <mesh key={`tl-${i}`} position={[xOff, 0.62, -1.56]}>
            <boxGeometry args={[0.24, 0.12, 0.05]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.9} />
          </mesh>
        ))}

        {/* 4 Rotating Wheels */}
        {wheelOffsets.map((pos, idx) => (
          <group key={`wheel-${idx}`} position={pos} rotation={[truck.wheelRotation, 0, Math.PI / 2]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.34, 0.34, 0.26, 20]} />
              <meshStandardMaterial color="#0f172a" roughness={0.9} metalness={0.15} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.18, 0.18, 0.28, 12]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
            </mesh>
          </group>
        ))}

        {/* Floating Truck Label */}
        <Text
          position={[0, 1.95, 0]}
          fontSize={0.28}
          color="#f8fafc"
          anchorX="center"
          anchorY="middle"
        >
          {`${truck.name} (${Math.round(truck.batteryPct)}%)`}
        </Text>
      </group>
    </group>
  );
};
