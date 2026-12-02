import React, { useMemo } from 'react';
import { Line, Text } from '@react-three/drei';
import {
  AGV_AISLE_PATHS,
  WAREHOUSE_DIMENSIONS,
} from '../store/factoryLayout';

export const WarehouseBuilding: React.FC<{ onFloorClick: () => void }> = ({ onFloorClick }) => {
  const { width, depth, wallHeight } = WAREHOUSE_DIMENSIONS;

  const gridLines = useMemo(() => {
    const lines: Array<[number, number, number][]> = [];
    for (let x = -width / 2; x <= width / 2; x += 2) {
      lines.push([
        [x, 0.008, -depth / 2],
        [x, 0.008, depth / 2],
      ]);
    }
    for (let z = -depth / 2; z <= depth / 2; z += 2) {
      lines.push([
        [-width / 2, 0.008, z],
        [width / 2, 0.008, z],
      ]);
    }
    return lines;
  }, [width, depth]);

  const trussPositions = [-16, -8, 0, 8, 16];

  return (
    <group>
      {/* Concrete Industrial Floor */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onFloorClick();
        }}
      >
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color="#141c2b" roughness={0.85} metalness={0.15} />
      </mesh>

      {/* Subtle 2m Floor Grid (matches Phase 2 A* navigation grid) */}
      {gridLines.map((pts, idx) => (
        <Line key={idx} points={pts} color="#1f2d47" lineWidth={1} transparent opacity={0.55} />
      ))}

      {/* Designated AGV Aisle Lane Markings */}
      {AGV_AISLE_PATHS.map((path, idx) => (
        <group key={`aisle-${idx}`}>
          <Line
            points={path.map((p) => [p.x, p.y, p.z] as [number, number, number])}
            color="#06b6d4"
            lineWidth={2.5}
            dashed
            dashSize={0.6}
            gapSize={0.4}
          />
        </group>
      ))}

      {/* Main AGV Highway Spine Decal */}
      <mesh position={[7.4, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.6, 22]} />
        <meshStandardMaterial color="#0d2137" roughness={0.9} transparent opacity={0.75} />
      </mesh>

      {/* Perimeter Walls (Back, Left, Right; Front open/low curb for clear camera view) */}
      {/* Back Wall (North, z = -depth/2) */}
      <mesh position={[0, wallHeight / 2, -depth / 2]} receiveShadow>
        <boxGeometry args={[width, wallHeight, 0.4]} />
        <meshStandardMaterial color="#0f172a" roughness={0.8} metalness={0.3} />
      </mesh>
      {/* Left Wall (West, x = -width/2) */}
      <mesh position={[-width / 2, wallHeight / 2, 0]} receiveShadow>
        <boxGeometry args={[0.4, wallHeight, depth]} />
        <meshStandardMaterial color="#0f172a" roughness={0.8} metalness={0.3} />
      </mesh>
      {/* Right Wall (East, x = +width/2) */}
      <mesh position={[width / 2, wallHeight / 2, 0]} receiveShadow>
        <boxGeometry args={[0.4, wallHeight, depth]} />
        <meshStandardMaterial color="#0f172a" roughness={0.8} metalness={0.3} />
      </mesh>
      {/* Front Safety Curb (South, z = +depth/2) */}
      <mesh position={[0, 0.35, depth / 2]} receiveShadow>
        <boxGeometry args={[width, 0.7, 0.35]} />
        <meshStandardMaterial color="#1e293b" roughness={0.7} metalness={0.4} />
      </mesh>

      {/* Clerestory Illuminated Wall Strips */}
      <mesh position={[0, wallHeight - 1.4, -depth / 2 + 0.25]}>
        <boxGeometry args={[width - 4, 1.1, 0.08]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.35} />
      </mesh>

      {/* Structural Steel Columns & Overhead Roof Trusses */}
      {trussPositions.map((x) => (
        <group key={`truss-${x}`}>
          {/* Back column */}
          <mesh position={[x, wallHeight / 2, -depth / 2 + 0.4]} castShadow>
            <boxGeometry args={[0.45, wallHeight, 0.45]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
          </mesh>
          {/* Overhead Beam */}
          <mesh position={[x, wallHeight - 0.3, 0]}>
            <boxGeometry args={[0.35, 0.4, depth - 0.5]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
          </mesh>
          {/* High-Bay Industrial LED Fixtures */}
          {[-8, 0, 8].map((z) => (
            <group key={`lamp-${x}-${z}`} position={[x, wallHeight - 0.65, z]}>
              <mesh>
                <boxGeometry args={[1.4, 0.14, 0.45]} />
                <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.4} />
              </mesh>
              <mesh position={[0, -0.08, 0]}>
                <boxGeometry args={[1.2, 0.04, 0.32]} />
                <meshStandardMaterial color="#e0f2fe" emissive="#bae6fd" emissiveIntensity={1.4} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Back Wall TwinForge Factory Branding */}
      <Text
        position={[0, 6.2, -depth / 2 + 0.3]}
        fontSize={1.45}
        color="#ff9900"
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.14}
      >
        TWINFORGE SMART FACTORY // SECTOR A1
      </Text>
    </group>
  );
};
