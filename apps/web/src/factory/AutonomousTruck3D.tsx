import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { Label3D as Text } from './Label3D';
import * as THREE from 'three';
import { useFactoryStore } from '../store/useFactoryStore';

export const AutonomousTruck3D: React.FC = () => {
  const truckId = useFactoryStore((s) => s.truck.id);
  const truckName = useFactoryStore((s) => s.truck.name);
  const batteryRounded = useFactoryStore((s) => Math.round(s.truck.batteryPct));
  const headlightsOn = useFactoryStore((s) => s.truck.headlightsOn);
  const isMoving = useFactoryStore((s) => s.truck.speed > 0.05);
  const activeRoute = useFactoryStore((s) => s.truck.activeRoute);
  const isSelected = useFactoryStore((s) => s.selectedEntity?.kind === 'TRUCK');
  const selectEntity = useFactoryStore((s) => s.selectEntity);

  const truckGroupRef = useRef<THREE.Group>(null);
  const wheelRefs = useRef<Array<THREE.Group | null>>([]);
  const initializedRef = useRef(false);

  // Never pass position/rotation as JSX props onto truckGroupRef or wheels —
  // otherwise every Zustand snapshot update overwrites the smooth 60 FPS useFrame lerp.
  useFrame((_, rawDelta) => {
    const grp = truckGroupRef.current;
    if (!grp) return;

    const latest = useFactoryStore.getState().truck;
    if (!initializedRef.current) {
      grp.position.set(latest.position.x, 0, latest.position.z);
      grp.rotation.y = latest.rotationY;
      for (const wheel of wheelRefs.current) {
        if (wheel) wheel.rotation.set(latest.wheelRotation, 0, Math.PI / 2);
      }
      initializedRef.current = true;
      return;
    }

    const dt = Math.min(rawDelta, 0.1);
    const alpha = 1 - Math.exp(-8.5 * dt);

    grp.position.x = THREE.MathUtils.lerp(grp.position.x, latest.position.x, alpha);
    grp.position.z = THREE.MathUtils.lerp(grp.position.z, latest.position.z, alpha);

    const angleDiff = Math.atan2(
      Math.sin(latest.rotationY - grp.rotation.y),
      Math.cos(latest.rotationY - grp.rotation.y)
    );
    grp.rotation.y += angleDiff * alpha;

    const moveDist = Math.hypot(
      latest.position.x - grp.position.x,
      latest.position.z - grp.position.z
    );
    if (latest.speed > 0.05 || moveDist > 0.02) {
      const spinSpeed = Math.max(latest.speed, moveDist * 3.5);
      for (const wheel of wheelRefs.current) {
        if (wheel) {
          wheel.rotation.x += spinSpeed * dt * 2.4;
        }
      }
    }
  });

  const batteryColor =
    batteryRounded > 50 ? '#16A34A' : batteryRounded > 25 ? '#F59E0B' : '#DC2626';

  const routePoints = useMemo(() => {
    if (activeRoute.length === 0) return [];
    const pos = useFactoryStore.getState().truck.position;
    return [
      [pos.x, 0.08, pos.z] as [number, number, number],
      ...activeRoute.map((wp) => [wp.x, 0.08, wp.z] as [number, number, number]),
    ];
  }, [activeRoute]);

  const wheelOffsets: Array<[number, number, number]> = [
    [-0.95, 0.34, 1.05],
    [0.95, 0.34, 1.05],
    [-0.95, 0.34, -1.05],
    [0.95, 0.34, -1.05],
  ];

  return (
    <group>
      {/* Active Planned A* Path Visualization */}
      {routePoints.length > 1 && (
        <Line points={routePoints} color="#F59E0B" lineWidth={3.5} dashed dashSize={0.5} gapSize={0.25} />
      )}

      {/* High-Contrast AGV Truck Assembly (transform owned strictly by useFrame) */}
      <group
        ref={truckGroupRef}
        onClick={(e) => {
          e.stopPropagation();
          selectEntity({ kind: 'TRUCK', id: truckId });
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
            emissiveIntensity={isMoving ? 1.4 : 0.45}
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
          <boxGeometry args={[0.04, 0.14, 1.4 * Math.max(0.08, batteryRounded / 100)]} />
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
                color={headlightsOn ? '#FEF08A' : '#94A3B8'}
                emissive={headlightsOn ? '#FDE047' : '#000000'}
                emissiveIntensity={headlightsOn ? 1.8 : 0}
              />
            </mesh>
          </group>
        ))}
        {headlightsOn && (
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
          <group
            key={`wheel-${idx}`}
            ref={(el) => {
              wheelRefs.current[idx] = el;
            }}
            position={pos}
          >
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
          {`${truckName} (${batteryRounded}%)`}
        </Text>
      </group>
    </group>
  );
};
