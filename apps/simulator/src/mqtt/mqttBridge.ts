import mqtt, { type MqttClient } from 'mqtt';
import type { MqttMessageLog } from '@twinforge/shared-types';

export type MqttTransportMode = 'LOCAL_IN_MEMORY_BUS' | 'EXTERNAL_MQTT_BROKER';

export class MqttBridge {
  readonly mode: MqttTransportMode;
  private client: MqttClient | null = null;
  private logs: MqttMessageLog[] = [];
  private seq = 1;
  private subscriptions = new Map<string, Set<(topic: string, payload: Record<string, unknown>) => void>>();

  constructor(brokerUrl?: string) {
    if (brokerUrl && brokerUrl.trim().length > 0) {
      this.mode = 'EXTERNAL_MQTT_BROKER';
      this.client = mqtt.connect(brokerUrl, {
        clientId: `twinforge-sim-${Date.now()}`,
        reconnectPeriod: 3000,
      });
      this.client.on('message', (topic, messageBuffer) => {
        try {
          const parsed = JSON.parse(messageBuffer.toString('utf-8')) as Record<string, unknown>;
          this.recordLog('SUBSCRIBE', topic, parsed);
          this.dispatchLocalSubscribers(topic, parsed);
        } catch {
          // Ignore malformed JSON frames
        }
      });
    } else {
      this.mode = 'LOCAL_IN_MEMORY_BUS';
    }
  }

  private recordLog(
    direction: 'PUBLISH' | 'SUBSCRIBE',
    topic: string,
    payload: Record<string, unknown>
  ): void {
    this.logs.unshift({
      id: `mqtt-${this.seq++}`,
      topic,
      payload,
      timestamp: Date.now(),
      direction,
    });
    if (this.logs.length > 80) {
      this.logs.length = 80;
    }
  }

  private topicMatches(pattern: string, topic: string): boolean {
    if (pattern === topic) return true;
    const pParts = pattern.split('/');
    const tParts = topic.split('/');
    for (let i = 0; i < pParts.length; i++) {
      if (pParts[i] === '#') return true;
      if (pParts[i] !== '+' && pParts[i] !== tParts[i]) return false;
    }
    return pParts.length === tParts.length;
  }

  private dispatchLocalSubscribers(topic: string, payload: Record<string, unknown>): void {
    for (const [pattern, handlers] of this.subscriptions.entries()) {
      if (this.topicMatches(pattern, topic)) {
        for (const handler of handlers) {
          handler(topic, payload);
        }
      }
    }
  }

  publish(topic: string, payload: Record<string, unknown>): void {
    this.recordLog('PUBLISH', topic, payload);
    if (this.client && this.client.connected) {
      this.client.publish(topic, JSON.stringify(payload), { qos: 1 });
    }
    if (this.mode === 'LOCAL_IN_MEMORY_BUS') {
      this.dispatchLocalSubscribers(topic, payload);
    }
  }

  subscribe(
    topicPattern: string,
    handler: (topic: string, payload: Record<string, unknown>) => void
  ): () => void {
    if (!this.subscriptions.has(topicPattern)) {
      this.subscriptions.set(topicPattern, new Set());
      if (this.client) {
        this.client.subscribe(topicPattern);
      }
    }
    this.subscriptions.get(topicPattern)!.add(handler);
    return () => {
      this.subscriptions.get(topicPattern)?.delete(handler);
    };
  }

  getLogs(): MqttMessageLog[] {
    return this.logs;
  }

  close(): void {
    if (this.client) {
      this.client.end(true);
      this.client = null;
    }
  }
}
