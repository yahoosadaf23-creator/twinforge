import type { EngineDomainEvent, FactorySimulationEngine } from '@twinforge/sim-engine';
import type { MqttBridge } from '../mqtt/mqttBridge';
import type { DeviceShadowManager, ShadowThingName } from '../mqtt/shadowStore';

/**
 * Publishes telemetry on configurable intervals (1 Hz default) and immediate domain events.
 * Avoids flooding MQTT or AWS with per-frame animation messages.
 */
export class TelemetryPublisher {
  private lastIntervalPublishAtMs = 0;
  private unsubscribeEngine: (() => void) | null = null;

  constructor(
    private readonly engine: FactorySimulationEngine,
    private readonly mqtt: MqttBridge,
    private readonly shadows: DeviceShadowManager,
    private readonly intervalMs = 1000
  ) {
    this.unsubscribeEngine = this.engine.onEvent((ev) => this.handleEngineEvent(ev));
  }

  private handleEngineEvent(event: EngineDomainEvent): void {
    if (event.eventType === 'SHADOW_SYNC') {
      this.shadows.reconcileReported(this.engine.getSnapshot());
      for (const thing of Object.keys(this.shadows.getAll()) as ShadowThingName[]) {
        const doc = this.shadows.get(thing);
        this.mqtt.publish(`$aws/things/${thing}/shadow/update/accepted`, {
          state: { reported: doc.reported, desired: doc.desired },
          version: doc.version,
        });
      }
      return;
    }

    this.mqtt.publish(`twinforge/events/${event.eventType.toLowerCase()}`, {
      source: event.source,
      timestamp: event.timestamp,
      ...event.payload,
    });
  }

  tick(nowMs = Date.now()): boolean {
    if (nowMs - this.lastIntervalPublishAtMs < this.intervalMs) {
      return false;
    }
    this.lastIntervalPublishAtMs = nowMs;

    const snap = this.engine.getSnapshot();
    this.shadows.reconcileReported(snap);

    this.mqtt.publish('twinforge/telemetry/conveyor', {
      assetId: snap.conveyor.id,
      status: snap.conveyor.status,
      speedMetersPerSec: snap.conveyor.speedMetersPerSec,
      motorTempC: snap.conveyor.motorTempC,
      boxesProcessed: snap.conveyor.boxesProcessed,
      timestamp: nowMs,
    });

    this.mqtt.publish('twinforge/telemetry/truck', {
      assetId: snap.truck.id,
      status: snap.truck.status,
      mode: snap.truck.mode,
      batteryPct: snap.truck.batteryPct,
      position: snap.truck.position,
      carriedCount: snap.truck.carriedBoxIds.length,
      totalDistanceMeters: snap.truck.totalDistanceMeters,
      timestamp: nowMs,
    });

    this.mqtt.publish('twinforge/telemetry/factory', {
      runState: snap.runState,
      simTimeSec: snap.simTimeSec,
      metrics: snap.metrics,
      timestamp: nowMs,
    });

    return true;
  }

  dispose(): void {
    this.unsubscribeEngine?.();
    this.unsubscribeEngine = null;
  }
}
