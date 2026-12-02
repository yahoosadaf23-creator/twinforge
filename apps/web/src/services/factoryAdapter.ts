import type {
  DataSourceMode,
  DeviceShadowDocument,
  FactorySnapshot,
  MqttMessageLog,
  SimulationCommand,
  ZoneId,
} from '@twinforge/shared-types';

export interface TelemetryEvent {
  timestamp: number;
  source: string;
  eventType: string;
  payload: Record<string, unknown>;
}

/**
 * Adapter boundary separating local simulation mode from backend simulator / AWS-connected mode.
 */
export interface FactoryDataAdapter {
  readonly mode: DataSourceMode;
  publishEvent(event: TelemetryEvent): void;
  sendMachineCommand(targetId: string, command: string, value?: unknown): Promise<void>;
  sendTruckCommand(command: string, destination?: ZoneId | 'LOADING_DOCK' | 'CHARGING_STATION'): Promise<void>;
  getRecentEvents(): TelemetryEvent[];
}

export class LocalFactoryAdapter implements FactoryDataAdapter {
  readonly mode: DataSourceMode = 'LOCAL_MOCK';
  private events: TelemetryEvent[] = [];
  private readonly maxEvents = 50;

  publishEvent(event: TelemetryEvent): void {
    this.events.unshift(event);
    if (this.events.length > this.maxEvents) {
      this.events.length = this.maxEvents;
    }
  }

  async sendMachineCommand(_targetId: string, _command: string, _value?: unknown): Promise<void> {
    return Promise.resolve();
  }

  async sendTruckCommand(
    _command: string,
    _destination?: ZoneId | 'LOADING_DOCK' | 'CHARGING_STATION'
  ): Promise<void> {
    return Promise.resolve();
  }

  getRecentEvents(): TelemetryEvent[] {
    return this.events;
  }
}

export interface RemoteStateMessage {
  type: 'STATE_UPDATE';
  snapshot: FactorySnapshot;
  shadows: Record<string, DeviceShadowDocument>;
  mqttMode: string;
  mqttLogs: MqttMessageLog[];
}

/**
 * Connects the frontend to the Phase 4 Node.js + MQTT backend simulator service.
 */
export class RemoteSimulatorClient {
  private ws: WebSocket | null = null;
  private readonly baseUrl: string;

  constructor(baseUrl = 'http://127.0.0.1:4000') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  connect(
    onState: (msg: RemoteStateMessage) => void,
    onStatus: (status: 'CONNECTING' | 'CONNECTED' | 'ERROR' | 'DISCONNECTED', message?: string) => void
  ): void {
    this.disconnect();
    onStatus('CONNECTING');

    const wsUrl = this.baseUrl.replace(/^http/, 'ws') + '/ws';
    try {
      const socket = new WebSocket(wsUrl);
      this.ws = socket;

      socket.onopen = () => onStatus('CONNECTED');
      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data)) as RemoteStateMessage;
          if (data.type === 'STATE_UPDATE') {
            onState(data);
          }
        } catch {
          // Ignore malformed frame
        }
      };
      socket.onerror = () => {
        onStatus('ERROR', `Unable to reach backend simulator at ${this.baseUrl}. Start it with: npm run dev:sim`);
      };
      socket.onclose = () => {
        if (this.ws === socket) {
          onStatus('DISCONNECTED');
        }
      };
    } catch (err) {
      onStatus('ERROR', (err as Error).message);
    }
  }

  async sendCommand(cmd: SimulationCommand): Promise<void> {
    const res = await fetch(`${this.baseUrl}/api/v1/commands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cmd),
    });
    if (!res.ok) {
      throw new Error(`Simulator command failed (${res.status})`);
    }
  }

  disconnect(): void {
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      old.close();
    }
  }
}

export const localFactoryAdapter = new LocalFactoryAdapter();
export const remoteSimulatorClient = new RemoteSimulatorClient(
  import.meta.env.VITE_SIMULATOR_URL || 'http://127.0.0.1:4000'
);
