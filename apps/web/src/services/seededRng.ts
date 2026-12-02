import type { BoxColor, ColorDistribution, RGBValue } from '@twinforge/shared-types';

/**
 * Mulberry32 deterministic pseudo-random number generator.
 * Ensures repeatable simulation runs and reproducible sensor experiments.
 */
export class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Returns a float in [0, 1). */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns a float in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
}

export const REFERENCE_RGB: Record<BoxColor, RGBValue> = {
  RED: { r: 228, g: 46, b: 46 },
  BLUE: { r: 37, g: 132, b: 245 },
  GREEN: { r: 34, g: 197, b: 94 },
  YELLOW: { r: 245, g: 196, b: 24 },
};

export const BOX_COLOR_HEX: Record<BoxColor, string> = {
  RED: '#e42e2e',
  BLUE: '#2584f5',
  GREEN: '#22c55e',
  YELLOW: '#f5c418',
};

export function pickWeightedColor(rng: SeededRng, dist: ColorDistribution): BoxColor {
  const entries: Array<[BoxColor, number]> = [
    ['RED', Math.max(0, dist.RED)],
    ['BLUE', Math.max(0, dist.BLUE)],
    ['GREEN', Math.max(0, dist.GREEN)],
    ['YELLOW', Math.max(0, dist.YELLOW)],
  ];
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  if (total <= 0) return 'RED';

  let cursor = rng.next() * total;
  for (const [color, weight] of entries) {
    cursor -= weight;
    if (cursor <= 0) return color;
  }
  return 'RED';
}

export interface SimulatedScanResult {
  detectedColor: BoxColor | 'UNKNOWN';
  rgb: RGBValue;
  confidence: number;
}

/**
 * Software-simulated RGB colour sensor readout.
 * Distinct from camera-based CV: models optical noise around calibrated RGB profiles.
 */
export function simulateRgbScan(rng: SeededRng, trueColor: BoxColor, rescanAttempt = 0): SimulatedScanResult {
  const ref = REFERENCE_RGB[trueColor];
  // Rescanning uses slower dwell / cleaner averaging, reducing sensor noise
  const noiseAmplitude = rescanAttempt > 0 ? 12 : 24;

  const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const rgb: RGBValue = {
    r: clamp255(ref.r + rng.range(-noiseAmplitude, noiseAmplitude)),
    g: clamp255(ref.g + rng.range(-noiseAmplitude, noiseAmplitude)),
    b: clamp255(ref.b + rng.range(-noiseAmplitude, noiseAmplitude)),
  };

  // Find closest reference profile via normalized Euclidean distance
  let bestColor: BoxColor = trueColor;
  let bestDist = Number.POSITIVE_INFINITY;
  (Object.keys(REFERENCE_RGB) as BoxColor[]).forEach((candidate) => {
    const cRef = REFERENCE_RGB[candidate];
    const dist = Math.hypot(rgb.r - cRef.r, rgb.g - cRef.g, rgb.b - cRef.b);
    if (dist < bestDist) {
      bestDist = dist;
      bestColor = candidate;
    }
  });

  // Base confidence inversely proportional to distance + slight deterministic jitter
  const rawConfidence = Math.max(0.45, Math.min(0.99, 1 - bestDist / 260 + rng.range(-0.04, 0.04)));
  const confidence = Math.round(rawConfidence * 100) / 100;

  if (confidence < 0.6) {
    return { detectedColor: 'UNKNOWN', rgb, confidence };
  }

  return { detectedColor: bestColor, rgb, confidence };
}
