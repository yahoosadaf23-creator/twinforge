import type { AwsFactoryEvent, DeviceShadowDocument, FactorySnapshot } from '@twinforge/shared-types';
import {
  createRuntimeDynamoDbPort,
  createRuntimeEventBridgePort,
  createRuntimeSiteWisePort,
  createRuntimeWsPort,
  getAwsTableConfig,
  type ApiGatewayWsPort,
  type DynamoDbPort,
  type EventBridgePort,
  type SiteWisePort,
} from '../shared/awsClients';

export interface IoTTelemetryEvent {
  topic?: string;
  assetId?: string;
  timestamp?: number;
  snapshot?: FactorySnapshot;
  shadows?: Record<string, DeviceShadowDocument>;
  motorTempC?: number;
  speedMetersPerSec?: number;
  batteryPct?: number;
  eventType?: AwsFactoryEvent['detailType'];
  detail?: Record<string, unknown>;
  boxId?: string;
  sampledRgb?: { r: number; g: number; b: number };
  rgb?: { r: number; g: number; b: number };
  weightKg?: number;
}

const TOPIC_TO_DETAIL_TYPE: Record<string, AwsFactoryEvent['detailType']> = {
  'twinforge/events/box_scanned': 'BoxScanned',
  'twinforge/events/box_rejected': 'BoxRejected',
  'twinforge/events/fault_raised': 'MachineFault',
  'twinforge/events/low_battery': 'LowBattery',
  'twinforge/events/obstacle_detected': 'ObstacleDetected',
};

export async function handleTelemetryIngest(
  event: IoTTelemetryEvent,
  deps?: {
    ddb?: DynamoDbPort;
    siteWise?: SiteWisePort;
    eb?: EventBridgePort;
    ws?: ApiGatewayWsPort;
  }
): Promise<{ siteWiseWrites: number; wsBroadcasts: number; eventForwarded: boolean }> {
  const cfg = getAwsTableConfig();
  const ddb = deps?.ddb ?? (await createRuntimeDynamoDbPort());
  const siteWiseEnabled = Boolean(deps?.siteWise) || process.env.SITEWISE_ENABLED === 'true';
  const siteWise = siteWiseEnabled ? (deps?.siteWise ?? (await createRuntimeSiteWisePort())) : undefined;
  const eb = deps?.eb ?? (await createRuntimeEventBridgePort());
  const ws = deps?.ws ?? (process.env.WS_MANAGEMENT_ENDPOINT ? await createRuntimeWsPort() : undefined);

  const nowMs = event.timestamp ?? Date.now();
  let siteWiseWrites = 0;

  const trySiteWiseWrite = async (propertyId: string, value: number) => {
    if (!event.assetId || !siteWise) return;
    try {
      await siteWise.putAssetPropertyValue({
        assetId: event.assetId,
        propertyId,
        value,
        timestampMs: nowMs,
      });
      siteWiseWrites++;
    } catch (err) {
      console.warn('SiteWise ingest skipped:', (err as Error).message);
    }
  };

  if (typeof event.motorTempC === 'number') {
    await trySiteWiseWrite('motorTempC', event.motorTempC);
  }
  if (typeof event.speedMetersPerSec === 'number') {
    await trySiteWiseWrite('speedMetersPerSec', event.speedMetersPerSec);
  }
  if (typeof event.batteryPct === 'number') {
    await trySiteWiseWrite('batteryPct', event.batteryPct);
  }

  const resolvedDetailType =
    event.eventType ?? (event.topic ? TOPIC_TO_DETAIL_TYPE[event.topic] : undefined);

  let eventForwarded = false;
  if (resolvedDetailType) {
    const detail = event.detail ?? {
      boxId: event.boxId,
      sampledRgb: event.sampledRgb ?? event.rgb,
      weightKg: event.weightKg ?? 12,
    };
    await eb.putEvent({
      detailType: resolvedDetailType,
      source: 'twinforge.iot.core',
      timestamp: nowMs,
      detail,
    });
    eventForwarded = true;
  }

  let wsBroadcasts = 0;
  if (event.snapshot) {
    await ddb.putItem(cfg.stateTable, {
      factoryId: 'twinforge-main',
      snapshot: event.snapshot,
      shadows: event.shadows ?? {},
      updatedAt: nowMs,
    });

    if (ws) {
      const connections = await ddb.scanItems<{ connectionId: string }>(cfg.wsConnectionsTable, 200);
      const frame = {
        type: 'STATE_UPDATE',
        snapshot: event.snapshot,
        shadows: event.shadows ?? {},
        mqttMode: 'AWS_IOT_CORE_TLS',
      };
      await Promise.all(
        connections.map(async (conn) => {
          try {
            await ws.postToConnection(conn.connectionId, frame);
            wsBroadcasts++;
          } catch {
            await ddb.deleteItem(cfg.wsConnectionsTable, { connectionId: conn.connectionId });
          }
        })
      );
    }
  }

  return { siteWiseWrites, wsBroadcasts, eventForwarded };
}

export const handler = async (event: IoTTelemetryEvent) => handleTelemetryIngest(event);
