import React from 'react';
import { Label3D as Text } from './Label3D';
import { useFactoryStore } from '../store/useFactoryStore';
import { CHARGING_STATION_POS, CONTROL_STATION_POS } from '../store/factoryLayout';

export const SupportStations3D: React.FC = () => {
  const chargingStation = useFactoryStore((s) => s.chargingStation);
  const controlStation = useFactoryStore((s) => s.controlStation);
  const selectedEntity = useFactoryStore((s) => s.selectedEntity);
  const selectEntity = useFactoryStore((s) => s.selectEntity);

  const isChargerSelected = selectedEntity?.kind === 'CHARGING_STATION';
  const isControlSelected = selectedEntity?.kind === 'CONTROL_STATION';
  const chargerGlow = chargingStation.status === 'CHARGING' ? '#16A34A' : '#2563EB';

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
            emissiveIntensity={chargingStation.status === 'CHARGING' ? 1.4 : 0.55}
          />
        </mesh>
        <mesh position={[2.6, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[1.1, 32]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.7} metalness={0.2} />
        </mesh>

        {/* Power Rectifier Cabinet */}
        <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.5, 2.7, 1.8]} />
          <meshStandardMaterial
            color={isChargerSelected ? '#DBEAFE' : '#FFFFFF'}
            metalness={0.25}
            roughness={0.35}
          />
        </mesh>
        {/* High-Voltage Safety Accent */}
        <mesh position={[0.77, 1.5, 0]}>
          <boxGeometry args={[0.05, 1.4, 1.2]} />
          <meshStandardMaterial color="#F59E0B" emissive="#F59E0B" emissiveIntensity={0.25} />
        </mesh>
        {/* Status Beacon */}
        <mesh position={[0, 2.88, 0]}>
          <cylinderGeometry args={[0.18, 0.18, 0.3, 16]} />
          <meshStandardMaterial color={chargerGlow} emissive={chargerGlow} emissiveIntensity={1.2} />
        </mesh>
        <Text
          position={[1.2, 3.3, 0]}
          fontSize={0.34}
          color="#172B4D"
          outlineWidth={0.03}
          outlineColor="#FFFFFF"
          anchorX="center"
        >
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
        <mesh position={[0, 0.2, 0]} receiveShadow castShadow>
          <boxGeometry args={[4.2, 0.4, 5.2]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.4} roughness={0.45} />
        </mesh>
        <mesh position={[-1.7, 1.75, 0]} castShadow>
          <boxGeometry args={[0.25, 2.7, 4.8]} />
          <meshStandardMaterial
            color={isControlSelected ? '#DBEAFE' : '#F8FAFC'}
            metalness={0.2}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, 3.15, 0]} castShadow>
          <boxGeometry args={[4.0, 0.22, 5.0]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0.4, 0.9, 0]} castShadow>
          <boxGeometry args={[1.1, 0.75, 3.6]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.25} roughness={0.5} />
        </mesh>
        {[-1.1, 0, 1.1].map((zOff, idx) => (
          <mesh key={`mon-${idx}`} position={[0.45, 1.58, zOff]} rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[0.92, 0.56, 0.06]} />
            <meshStandardMaterial
              color="#2563EB"
              emissive={idx === 1 ? '#F59E0B' : '#3B82F6'}
              emissiveIntensity={0.85}
            />
          </mesh>
        ))}
        <Text
          position={[1.6, 3.58, 0]}
          rotation={[0, Math.PI / 2, 0]}
          fontSize={0.34}
          color="#172B4D"
          anchorX="center"
        >
          CONTROL STATION
        </Text>
      </group>
    </group>
  );
};
