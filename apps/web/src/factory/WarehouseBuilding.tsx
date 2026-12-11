import React, { useMemo } from 'react';
import { Line } from '@react-three/drei';
import { Label3D as Text } from './Label3D';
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
      {/* Light Grey Industrial Concrete Floor */}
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
        <meshStandardMaterial color="#D5DCE6" roughness={0.82} metalness={0.08} />
      </mesh>

      {/* Subtle 2m Floor Grid (matches A* navigation grid) */}
      {gridLines.map((pts, idx) => (
        <Line key={idx} points={pts} color="#94A3B8" lineWidth={1} transparent opacity={0.45} />
      ))}

      {/* Main AGV Highway Spine Decal */}
      <mesh position={[7.4, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.6, 22]} />
        <meshStandardMaterial color="#DBEAFE" roughness={0.85} transparent opacity={0.85} />
      </mesh>

      {/* Designated AGV Aisle Lane Markings */}
      {AGV_AISLE_PATHS.map((path, idx) => (
        <group key={`aisle-${idx}`}>
          <Line
            points={path.map((p) => [p.x, p.y, p.z] as [number, number, number])}
            color="#2563EB"
            lineWidth={2.5}
            dashed
            dashSize={0.6}
            gapSize={0.4}
          />
        </group>
      ))}

      {/* Perimeter Walls (Light Grey / Off-White Insulated Panels) */}
      {/* Back Wall (North, z = -depth/2) */}
      <mesh position={[0, wallHeight / 2, -depth / 2]} receiveShadow>
        <boxGeometry args={[width, wallHeight, 0.4]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.75} metalness={0.12} />
      </mesh>
      {/* Left Wall (West, x = -width/2) */}
      <mesh position={[-width / 2, wallHeight / 2, 0]} receiveShadow>
        <boxGeometry args={[0.4, wallHeight, depth]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.75} metalness={0.12} />
      </mesh>
      {/* Right Wall (East, x = +width/2) */}
      <mesh position={[width / 2, wallHeight / 2, 0]} receiveShadow>
        <boxGeometry args={[0.4, wallHeight, depth]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.75} metalness={0.12} />
      </mesh>
      {/* Front Safety Curb (South, z = +depth/2) */}
      <mesh position={[0, 0.28, depth / 2]} receiveShadow>
        <boxGeometry args={[width, 0.56, 0.32]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.65} metalness={0.2} />
      </mesh>

      {/* Clerestory Daylight Window Strips */}
      <mesh position={[0, wallHeight - 1.4, -depth / 2 + 0.25]}>
        <boxGeometry args={[width - 4, 1.1, 0.08]} />
        <meshStandardMaterial color="#E0F2FE" emissive="#BAE6FD" emissiveIntensity={0.45} />
      </mesh>

      {/* Structural Steel Columns & High-Bay Roof Trusses (positioned unobtrusively along upper perimeter) */}
      {trussPositions.map((x) => (
        <group key={`truss-${x}`}>
          <mesh position={[x, wallHeight / 2, -depth / 2 + 0.4]} castShadow>
            <boxGeometry args={[0.4, wallHeight, 0.4]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.55} roughness={0.4} />
          </mesh>
          <mesh position={[x, wallHeight + 0.35, -depth / 2 + 3.2]}>
            <boxGeometry args={[0.28, 0.28, 6.0]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.55} roughness={0.4} />
          </mesh>
          {[-12].map((z) => (
            <group key={`lamp-${x}-${z}`} position={[x, wallHeight + 0.1, z]}>
              <mesh>
                <boxGeometry args={[1.4, 0.12, 0.45]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.6} roughness={0.4} />
              </mesh>
              <mesh position={[0, -0.07, 0]}>
                <boxGeometry args={[1.2, 0.04, 0.32]} />
                <meshStandardMaterial color="#FFFFFF" emissive="#F8FAFC" emissiveIntensity={1.2} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Back Wall TwinForge Factory Branding */}
      <Text
        position={[0, 5.8, -depth / 2 + 0.32]}
        fontSize={1.35}
        color="#172B4D"
        outlineWidth={0.04}
        outlineColor="#FFFFFF"
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.12}
      >
        TWINFORGE SMART FACTORY // SECTOR A1
      </Text>
    </group>
  );
};
