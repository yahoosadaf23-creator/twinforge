import type { BoxColor, BoxStatus, RGBValue, ZoneId } from '@twinforge/shared-types';
import {
  createRuntimeDynamoDbPort,
  createRuntimeEventBridgePort,
  getAwsTableConfig,
  type DynamoDbPort,
  type EventBridgePort,
} from '../shared/awsClients';

const REFERENCE_RGB: Record<BoxColor, RGBValue> = {
  RED: { r: 225, g: 52, b: 52 },
  BLUE: { r: 42, g: 120, b: 235 },
  GREEN: { r: 46, g: 185, b: 92 },
  YELLOW: { r: 240, g: 190, b: 40 },
};

const COLOR_TO_ZONE: Record<BoxColor, ZoneId> = {
  RED: 'RED_ZONE',
  BLUE: 'BLUE_ZONE',
  GREEN: 'GREEN_ZONE',
  YELLOW: 'YELLOW_ZONE',
};

export interface ColorDetectInput {
  boxId?: string;
  sampledRgb?: RGBValue;
  rgb?: RGBValue;
  weightKg?: number;
  rescanAttempts?: number;
  detail?: {
    boxId?: string;
    sampledRgb?: RGBValue;
    rgb?: RGBValue;
    weightKg?: number;
    rescanAttempts?: number;
  };
}

export interface ColorDetectResult {
  boxId: string;
  detectedColor: BoxColor | 'UNKNOWN';
  confidence: number;
  status: BoxStatus;
  destinationZone: ZoneId | 'REJECTION_AREA';
  rescanRequired: boolean;
  rejected: boolean;
}

export function classifyBoxRgb(
  rgb: RGBValue,
  rescanAttempts = 0
): Omit<ColorDetectResult, 'boxId'> {
  let bestColor: BoxColor = 'RED';
  let minDistance = Infinity;

  for (const color of Object.keys(REFERENCE_RGB) as BoxColor[]) {
    const ref = REFERENCE_RGB[color];
    const dist = Math.hypot(rgb.r - ref.r, rgb.g - ref.g, rgb.b - ref.b);
    if (dist < minDistance) {
      minDistance = dist;
      bestColor = color;
    }
  }

  // Max Euclidean distance in RGB cube is ~441.67
  const confidence = Number(Math.max(0, Math.min(1, 1 - minDistance / 220)).toFixed(3));

  if (confidence >= 0.8) {
    return {
      detectedColor: bestColor,
      confidence,
      status: 'SCANNED',
      destinationZone: COLOR_TO_ZONE[bestColor],
      rescanRequired: false,
      rejected: false,
    };
  }

  if (confidence >= 0.6 && rescanAttempts < 1) {
    return {
      detectedColor: bestColor,
      confidence,
      status: 'RESCANNING',
      destinationZone: COLOR_TO_ZONE[bestColor],
      rescanRequired: true,
      rejected: false,
    };
  }

  return {
    detectedColor: 'UNKNOWN',
    confidence,
    status: 'REJECTED',
    destinationZone: 'REJECTION_AREA',
    rescanRequired: false,
    rejected: true,
  };
}

export async function handleColorDetect(
  rawInput: ColorDetectInput,
  deps?: { ddb?: DynamoDbPort; eb?: EventBridgePort }
): Promise<ColorDetectResult> {
  const cfg = getAwsTableConfig();
  const ddb = deps?.ddb ?? (await createRuntimeDynamoDbPort());
  const eb = deps?.eb ?? (await createRuntimeEventBridgePort());

  const src = rawInput.detail ?? rawInput;
  const boxId = src.boxId ?? 'BOX-UNKNOWN';
  const sampledRgb = src.sampledRgb ?? src.rgb;
  if (!sampledRgb || typeof sampledRgb.r !== 'number') {
    throw new Error(`Missing sampledRgb/rgb payload for box ${boxId}`);
  }

  const classification = classifyBoxRgb(sampledRgb, src.rescanAttempts ?? 0);
  const result: ColorDetectResult = {
    boxId,
    ...classification,
  };

  await ddb.putItem(cfg.boxesTable, {
    boxId,
    sampledRgb,
    detectedColor: result.detectedColor,
    confidence: result.confidence,
    status: result.status,
    destinationZone: result.destinationZone,
    weightKg: src.weightKg ?? 12,
    rescanAttempts: src.rescanAttempts ?? 0,
    updatedAt: Date.now(),
  });

  await eb.putEvent({
    detailType: result.rejected ? 'BoxRejected' : 'BoxScanned',
    source: 'twinforge.lambda',
    timestamp: Date.now(),
    detail: result as unknown as Record<string, unknown>,
  });

  return result;
}

export const handler = async (event: ColorDetectInput) => handleColorDetect(event);
