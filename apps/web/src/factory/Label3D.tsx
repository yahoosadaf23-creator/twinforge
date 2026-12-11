import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';

export interface Label3DProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  fontSize?: number;
  color?: string;
  outlineWidth?: number;
  outlineColor?: string;
  anchorX?: 'left' | 'center' | 'right';
  anchorY?: 'top' | 'middle' | 'bottom';
  letterSpacing?: number;
  children: React.ReactNode;
}

/**
 * Offline-safe 3D signboard label using an HTML5 CanvasTexture so 3D factory
 * signs never depend on external Troika CDN font fetches.
 */
export const Label3D: React.FC<Label3DProps> = ({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  fontSize = 0.3,
  color = '#172B4D',
  outlineWidth = 0,
  outlineColor = '#FFFFFF',
  children,
}) => {
  const text = useMemo(() => {
    if (Array.isArray(children)) {
      return children.map((c) => String(c ?? '')).join('');
    }
    return String(children ?? '');
  }, [children]);

  const { texture, widthWorld, heightWorld } = useMemo(() => {
    const canvas = document.createElement('canvas');
    const pxFont = 64;
    const font = `700 ${pxFont}px "Inter", "Segoe UI", system-ui, -apple-system, sans-serif`;
    const ctx = canvas.getContext('2d');

    let textWidth = Math.max(120, text.length * 42);
    if (ctx) {
      ctx.font = font;
      textWidth = Math.max(64, Math.ceil(ctx.measureText(text).width));
    }

    const padX = 28;
    const padY = 20;
    canvas.width = Math.min(2048, textWidth + padX * 2);
    canvas.height = pxFont + padY * 2;

    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;

      if (outlineWidth > 0) {
        ctx.strokeStyle = outlineColor;
        ctx.lineWidth = Math.max(6, Math.round(outlineWidth * 180));
        ctx.lineJoin = 'round';
        ctx.strokeText(text, cx, cy);
      }

      ctx.fillStyle = color;
      ctx.fillText(text, cx, cy);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;

    const scale = fontSize / pxFont;
    return {
      texture: tex,
      widthWorld: canvas.width * scale,
      heightWorld: canvas.height * scale,
    };
  }, [text, fontSize, color, outlineWidth, outlineColor]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[widthWorld, heightWorld]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  );
};
