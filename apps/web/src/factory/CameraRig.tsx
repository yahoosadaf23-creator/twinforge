import React, { useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useFactoryStore } from '../store/useFactoryStore';

const PRESET_VIEWS = {
  isometric: {
    pos: new THREE.Vector3(-18, 19, 25),
    target: new THREE.Vector3(1, 0.5, -1),
  },
  top: {
    pos: new THREE.Vector3(0, 38, 0.01),
    target: new THREE.Vector3(0, 0, 0),
  },
  orbit: {
    pos: new THREE.Vector3(0, 14, 27),
    target: new THREE.Vector3(0, 0.8, -1),
  },
} as const;

export const CameraRig: React.FC = () => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const cameraPreset = useFactoryStore((s) => s.cameraPreset);

  const isTransitioningRef = useRef(false);
  const desiredPosRef = useRef(new THREE.Vector3(-18, 19, 25));
  const desiredTargetRef = useRef(new THREE.Vector3(1, 0.5, -1));
  const prevTruckPosRef = useRef(new THREE.Vector3());

  useEffect(() => {
    const truckPos = useFactoryStore.getState().truck.position;
    if (cameraPreset === 'follow-truck') {
      prevTruckPosRef.current.set(truckPos.x, truckPos.y, truckPos.z);
      desiredTargetRef.current.set(truckPos.x, 1.0, truckPos.z);
      desiredPosRef.current.set(truckPos.x - 8, 9.5, truckPos.z + 11);
      isTransitioningRef.current = true;
    } else {
      const view = PRESET_VIEWS[cameraPreset];
      desiredPosRef.current.copy(view.pos);
      desiredTargetRef.current.copy(view.target);
      isTransitioningRef.current = true;
    }
  }, [cameraPreset]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (cameraPreset === 'follow-truck') {
      const tPos = useFactoryStore.getState().truck.position;
      const dx = tPos.x - prevTruckPosRef.current.x;
      const dz = tPos.z - prevTruckPosRef.current.z;
      prevTruckPosRef.current.set(tPos.x, tPos.y, tPos.z);

      if (isTransitioningRef.current) {
        const lerpAlpha = Math.min(1, delta * 5);
        camera.position.lerp(desiredPosRef.current, lerpAlpha);
        controls.target.lerp(desiredTargetRef.current, lerpAlpha);
        if (camera.position.distanceTo(desiredPosRef.current) < 0.25) {
          isTransitioningRef.current = false;
        }
      } else if (Math.abs(dx) > 0.0001 || Math.abs(dz) > 0.0001) {
        camera.position.x += dx;
        camera.position.z += dz;
        controls.target.x += dx;
        controls.target.z += dz;
      }
      controls.update();
      return;
    }

    if (isTransitioningRef.current) {
      const lerpAlpha = Math.min(1, delta * 5.5);
      camera.position.lerp(desiredPosRef.current, lerpAlpha);
      controls.target.lerp(desiredTargetRef.current, lerpAlpha);
      if (
        camera.position.distanceTo(desiredPosRef.current) < 0.15 &&
        controls.target.distanceTo(desiredTargetRef.current) < 0.15
      ) {
        isTransitioningRef.current = false;
      }
      controls.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={6}
      maxDistance={52}
      maxPolarAngle={Math.PI / 2 - 0.05}
      onStart={() => {
        // Yield immediately if user drags/zooms manually
        if (cameraPreset !== 'follow-truck') {
          isTransitioningRef.current = false;
        }
      }}
    />
  );
};
