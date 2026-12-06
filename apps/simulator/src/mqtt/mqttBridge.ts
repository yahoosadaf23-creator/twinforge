import fs from 'node:fs';
import mqtt, { type IClientOptions, type MqttClient } from 'mqtt';
import type { MqttMessageLog } from '@twinforge/shared-types';

export type MqttTransportMode = 'AWS_IOT_CORE_TLS' | 'EXTERNAL_MQTT_BROKER';

export interface AwsIotCoreTlsConfig {
  endpoint: string;
  certPath: string;
  keyPath: string;
  caPath: string;
  clientId?: string;
}

export interface MqttBridgeOptions {
  awsIot?: AwsIotCoreTlsConfig;
  brokerUrl?: string;
  clientFactory?: () => MqttClient;
}

export function loadAwsIotConfigFromEnv(env: NodeJS.ProcessEnv = process.env): AwsIotCoreTlsConfig | undefined {
  const endpoint = env.AWS_IOT_ENDPOINT?.trim();
  const certPath = env.AWS_IOT_CERT_PATH?.trim();
  const keyPath = env.AWS_IOT_KEY_PATH?.trim();
  const caPath = env.AWS_IOT_CA_PATH?.trim();
  const clientId = env.AWS_IOT_CLIENT_ID?.trim();

  if (!endpoint && !certPath && !keyPath && !caPath) {
    return undefined;
  }

  if (!endpoint || !certPath || !keyPath || !caPath) {
    throw new Error(
      'Incomplete AWS IoT Core TLS configuration. Set AWS_IOT_ENDPOINT, AWS_IOT_CERT_PATH, AWS_IOT_KEY_PATH, and AWS_IOT_CA_PATH.'
    );
  }

  return { endpoint, certPath, keyPath, caPath, clientId };
}

/**
 * Strict MQTT bridge requiring AWS IoT Core mTLS or an explicit external broker.
 * Local in-memory bypasses are disabled in Phase 5+.
 */
export class MqttBridge {
  readonly mode: MqttTransportMode;
  private client: MqttClient;
  private logs: MqttMessageLog[] = [];
  private seq = 1;
  private subscriptions = new Map<string, Set<(topic: string, payload: Record<string, unknown>) => void>>();

  constructor(options: MqttBridgeOptions = {}) {
    if (options.clientFactory) {
      this.mode = 'AWS_IOT_CORE_TLS';
      this.client = options.clientFactory();
    } else if (options.awsIot) {
      this.mode = 'AWS_IOT_CORE_TLS';
      const { endpoint, certPath, keyPath, caPath, clientId } = options.awsIot;
      const cleanEndpoint = endpoint.replace(/^mqtts?:\/\//, '').replace(/:\d+$/, '');
      const clientOpts: IClientOptions = {
        clientId: clientId ?? `twinforge-edge-${Date.now()}`,
        protocol: 'mqtts',
        port: 8883,
        cert: fs.readFileSync(certPath),
        key: fs.readFileSync(keyPath),
        ca: fs.readFileSync(caPath),
        rejectUnauthorized: true,
        reconnectPeriod: 3000,
      };
      this.client = mqtt.connect(`mqtts://${cleanEndpoint}:8883`, clientOpts);
    } else if (options.brokerUrl && options.brokerUrl.trim().length > 0) {
      this.mode = 'EXTERNAL_MQTT_BROKER';
      this.client = mqtt.connect(options.brokerUrl.trim(), {
        clientId: `twinforge-edge-${Date.now()}`,
        reconnectPeriod: 3000,
      });
    } else {
      throw new Error(
        'AWS IoT Core TLS configuration required: set AWS_IOT_ENDPOINT, AWS_IOT_CERT_PATH, AWS_IOT_KEY_PATH, and AWS_IOT_CA_PATH (local in-memory MQTT bypass is disabled).'
      );
    }

    this.client.on('connect', () => {
      console.log(`[MqttBridge] Connected (${this.mode})`);
    });
    this.client.on('error', (err) => {
      console.error('[MqttBridge] Error:', err.message);
    });

    this.client.on('message', (topic, messageBuffer) => {
      try {
        const parsed = JSON.parse(messageBuffer.toString('utf-8')) as Record<string, unknown>;
        this.recordLog('SUBSCRIBE', topic, parsed);
        this.dispatchSubscribers(topic, parsed);
      } catch {
        // Ignore malformed JSON frames
      }
    });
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

  private dispatchSubscribers(topic: string, payload: Record<string, unknown>): void {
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
    this.client.publish(topic, JSON.stringify(payload), { qos: 1 }, (err) => {
      if (err) {
        console.error(`[MqttBridge] Publish failed for ${topic}:`, err.message);
      }
    });
  }

  onConnect(handler: () => void): void {
    this.client.on('connect', handler);
  }

  subscribe(
    topicPattern: string,
    handler: (topic: string, payload: Record<string, unknown>) => void
  ): () => void {
    if (!this.subscriptions.has(topicPattern)) {
      this.subscriptions.set(topicPattern, new Set());
      this.client.subscribe(topicPattern, { qos: 1 });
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
    this.client.end(true);
  }
}
