import React from 'react';
import { Text } from '@react-three/drei';
import { useFactoryStore } from '../store/useFactoryStore';
import { CHARGING_STATION_POS, CONTROL_STATION_POS } from '../store/factoryLayout';

export const SupportStations3D: React.FC = () => {
  const chargingStation = useFactoryStore((s) => s.chargingStation);
  const controlStation = useFactoryStore((s) => s.controlStation);
  const selectedEntity = useFactoryStore((s) => s.selectedEntity);
  const selectEntity = useFactoryStore((s) => s.selectEntity);

  const isChargerSelected = selectedEntity?.kind === 'CHARGING_STATION';
  const isControlSelected = selectedEntity?.kind === 'CONTROL_STATION';
  const chargerGlow = chargingStation.status === 'CHARGING' ? '#22c55e' : '#06b6d4';

  return (
    <group>
      {/* Truck Charging Station */}
      <group
        position={[CHARGING_STATION_POS.x, 0, CHARGING_STATION_POS.z]}
        onClick={(e) => {
          e.stopPropagation();
          selectEntity({ kind: 'CHARGING_STATION', id: chargingStation.id });
        }}
      >
        {/* Floor Inductive Pad */}
        <mesh position={[2.6, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[1.1, 1.55, 32]} />
          <meshStandardMaterial
            color={chargerGlow}
            emissive={chargerGlow}
            emissiveIntensity={chargingStation.status === 'CHARGING' ? 1.8 : 0.7}
          />
        </mesh>
        <mesh position={[2.6, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[1.1, 32]} />
          <meshStandardMaterial color="#0f172a" roughness={0.8} metalness={0.3} />
        </mesh>

        {/* Power Rectifier Cabinet */}
        <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.5, 2.7, 1.8]} />
          <meshStandardMaterial
            color={isChargerSelected ? '#0891b2' : '#1e293b'}
            metalness={0.65}
            roughness={0.35}
          />
        </mesh>
        {/* High-Voltage AWS Orange Accent */}
        <mesh position={[0.77, 1.5, 0]}>
          <boxGeometry args={[0.05, 1.4, 1.2]} />
          <meshStandardMaterial color="#ff9900" emissive="#f97316" emissiveIntensity={0.4} />
        </mesh>
        {/* Status Beacon */}
        <mesh position={[0, 2.88, 0]}>
          <cylinderGeometry args={[0.18, 0.18, 0.3, 16]} />
          <meshStandardMaterial color={chargerGlow} emissive={chargerGlow} emissiveIntensity={1.6} />
        </mesh>
        <Text position={[1.2, 3.25, 0]} fontSize={0.34} color="#06b6d4" anchorX="center">
          EV CHARGING BAY
        </Text>
      </group>

      {/* Factory Control & Monitoring Station */}
      <group
        position={[CONTROL_STATION_POS.x, 0, CONTROL_STATION_POS.z]}
        onClick={(e) => {
          e.stopPropagation();
          selectEntity({ kind: 'CONTROL_STATION', id: controlStation.id });
        }}
      >
        {/* Raised Platform */}
        <mesh position={[0, 0.2, 0]} receiveShadow castShadow>
          <boxGeometry args={[4.2, 0.4, 5.2]} />
          <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.5} />
        </mesh>
        {/* Booth Back & Side Walls */}
        <mesh position={[-1.7, 1.75, 0]} castShadow>
          <boxGeometry args={[0.25, 2.7, 4.8]} />
          <meshStandardMaterial
            color={isControlSelected ? '#0891b2' : '#0f172a'}
            metalness={0.6}
            roughness={0.4}
          />
        </mesh>
        {/* Roof Canopy */}
        <mesh position={[0, 3.15, 0]} castShadow>
          <boxGeometry args={[4.0, 0.22, 5.0]} />
          <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
        </mesh>
        {/* Operator Desk */}
        <mesh position={[0.4, 0.9, 0]} castShadow>
          <boxGeometry args={[1.1, 0.75, 3.6]} />
          <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.6} />
        </mesh>
        {/* 3 Glowing Telemetry Monitors */}
        {[-1.1, 0, 1.1].map((zOff, idx) => (
          <mesh key={`mon-${idx}`} position={[0.45, 1.58, zOff]} rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[0.92, 0.56, 0.06]} />
            <meshStandardMaterial
              color="#0284c7"
              emissive={idx === 1 ? '#ff9900' : '#06b6d4'}
              emissiveIntensity={0.95}
            />
          </mesh>
        ))}
        <Text
          position={[1.6, 3.55, 0]}
          rotation={[0, Math.PI / 2, 0]}
          fontSize={0.34}
          color="#f8fafc"
          anchorX="center"
        >
          CONTROL STATION
        </Text>
      </group>
    </group>
  );
};
