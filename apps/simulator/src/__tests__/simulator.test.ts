import { EventEmitter } from 'node:events';
import type { MqttClient } from 'mqtt';
import { afterEach, describe, expect, it } from 'vitest';
import { MqttBridge } from '../mqtt/mqttBridge';
import { TwinForgeSimulatorService } from '../server';

class MockIotMqttClient extends EventEmitter {
  published: Array<{ topic: string; payload: Record<string, unknown> }> = [];
  subscribedTopics: string[] = [];

  publish(topic: string, message: string | Buffer): this {
    this.published.push({
      topic,
      payload: JSON.parse(message.toString('utf-8')) as Record<string, unknown>,
    });
    return this;
  }

  subscribe(topic: string): this {
    this.subscribedTopics.push(topic);
    return this;
  }

  end(): this {
    return this;
  }
}

describe('TwinForge Edge Simulator & AWS IoT Core MQTT Bridge', () => {
  let service: TwinForgeSimulatorService | null = null;

  afterEach(async () => {
    if (service) {
      await service.stop();
      service = null;
    }
  });

  it('rejects startup without AWS IoT Core or external broker configuration (no local bypass)', () => {
    expect(() => new MqttBridge()).toThrow(/AWS IoT Core TLS configuration required/i);
  });

  it('executes commands, reconciles Device Shadows, and publishes to AWS IoT Core topics', () => {
    const mockClient = new MockIotMqttClient();
    service = new TwinForgeSimulatorService({
      telemetryIntervalMs: 10,
      mqttOptions: { clientFactory: () => mockClient as unknown as MqttClient },
    });

    expect(service.mqtt.mode).toBe('AWS_IOT_CORE_TLS');
    expect(mockClient.subscribedTopics).toContain('twinforge/commands/+');
    expect(mockClient.subscribedTopics).toContain('$aws/things/+/shadow/update/delta');

    // Simulate incoming AWS IoT Core Shadow Delta for conveyor speed
    mockClient.emit(
      'message',
      '$aws/things/conveyor-main/shadow/update/delta',
      Buffer.from(JSON.stringify({ state: { speedMetersPerSec: 3.6 } }))
    );

    const conveyorShadow = service.shadows.get('conveyor-main');
    expect(conveyorShadow.desired.speedMetersPerSec).toBe(3.6);
    expect(conveyorShadow.reported.speedMetersPerSec).toBe(3.6);

    service.executeCommand({ type: 'SIM_START' });
    service.executeCommand({ type: 'BOX_GENERATE', color: 'GREEN' });
    service.telemetry.tick(Date.now() + 100);

    const snap = service.engine.getSnapshot();
    expect(snap.runState).toBe('RUNNING');
    expect(snap.metrics.totalGenerated).toBeGreaterThanOrEqual(1);
    expect(mockClient.published.some((p) => p.topic === 'twinforge/telemetry/conveyor')).toBe(true);
    expect(mockClient.published.some((p) => p.topic === 'twinforge/telemetry/truck')).toBe(true);
  });
});
