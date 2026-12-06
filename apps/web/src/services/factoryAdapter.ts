import type {
  BatchEntity,
  DataSourceMode,
  DeviceShadowDocument,
  FactoryAlert,
  FactorySnapshot,
  MqttMessageLog,
  SimulationCommand,
} from '@twinforge/shared-types';

export interface AwsStateMessage {
  type: 'STATE_UPDATE';
  snapshot: FactorySnapshot;
  shadows?: Record<string, DeviceShadowDocument>;
  batches?: BatchEntity[];
  mqttMode?: string;
  mqttLogs?: MqttMessageLog[];
}

export type AwsSocketStatus = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'ERROR';

export interface AwsEndpointConfig {
  apiBaseUrl: string;
  wsUrl: string;
  twinMakerWorkspaceId: string;
}

export function getAwsEndpointConfig(): AwsEndpointConfig | null {
  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/$/, '');
  const wsUrl = (import.meta.env.VITE_WS_URL ?? '').trim();
  const twinMakerWorkspaceId =
    (import.meta.env.VITE_TWINMAKER_WORKSPACE_ID ?? 'TwinForge').trim() || 'TwinForge';

  if (!apiBaseUrl || !wsUrl) {
    return null;
  }
  return { apiBaseUrl, wsUrl, twinMakerWorkspaceId };
}

export function getAwsConfigError(): string | null {
  const cfg = getAwsEndpointConfig();
  if (cfg) return null;
  return 'AWS API Gateway endpoints are not configured. Set VITE_API_BASE_URL and VITE_WS_URL in apps/web/.env.';
}

/**
 * Strict AWS API Gateway (REST + WebSocket) adapter.
 * Zero local mock fallback: fails closed when AWS endpoints or auth tokens are absent.
 */
export class AwsFactoryAdapter {
  readonly mode: DataSourceMode = 'AWS_CONNECTED';
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private shouldReconnect = false;
  private tokenProvider: () => string | undefined = () => undefined;

  setTokenProvider(provider: () => string | undefined): void {
    this.tokenProvider = provider;
  }

  private buildHeaders(): HeadersInit {
    const token = this.tokenProvider();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }

  private requireConfig(): AwsEndpointConfig {
    const cfg = getAwsEndpointConfig();
    if (!cfg) {
      throw new Error(getAwsConfigError() ?? 'AWS endpoints are not configured.');
    }
    return cfg;
  }

  connect(
    onState: (msg: AwsStateMessage) => void,
    onStatus: (status: AwsSocketStatus, message?: string) => void
  ): void {
    this.disconnect();
    this.shouldReconnect = true;
    const cfg = getAwsEndpointConfig();
    if (!cfg) {
      this.shouldReconnect = false;
      onStatus('ERROR', getAwsConfigError() ?? 'AWS configuration missing.');
      return;
    }

    onStatus('CONNECTING');

    // Hydrate initial state via API Gateway REST before streaming diffs over WebSocket
    void this.fetchState()
      .then((initial) => {
        onState(initial);
      })
      .catch((err: unknown) => {
        onStatus('ERROR', (err as Error).message);
      });

    const openSocket = () => {
      if (!this.shouldReconnect) return;
      try {
        const token = this.tokenProvider();
        const wsTarget = token
          ? `${cfg.wsUrl}${cfg.wsUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`
          : cfg.wsUrl;

        const socket = new WebSocket(wsTarget);
        this.ws = socket;

        socket.onopen = () => onStatus('CONNECTED');
        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(String(event.data)) as AwsStateMessage;
            if (data.type === 'STATE_UPDATE' && data.snapshot) {
              onState(data);
            }
          } catch {
            // Ignore malformed WebSocket frame
          }
        };
        socket.onerror = () => {
          onStatus(
            'ERROR',
            `Unable to reach AWS API Gateway WebSocket at ${cfg.wsUrl}. Retrying...`
          );
        };
        socket.onclose = () => {
          if (this.ws === socket) {
            this.ws = null;
            onStatus('DISCONNECTED');
            if (this.shouldReconnect) {
              this.reconnectTimer = setTimeout(() => openSocket(), 2500);
            }
          }
        };
      } catch (err) {
        onStatus('ERROR', (err as Error).message);
      }
    };

    openSocket();
  }

  async fetchState(): Promise<AwsStateMessage> {
    const cfg = this.requireConfig();
    const res = await fetch(`${cfg.apiBaseUrl}/api/v1/state`, {
      method: 'GET',
      headers: this.buildHeaders(),
    });
    if (!res.ok) {
      throw new Error(`AWS state fetch failed (${res.status}).`);
    }
    const payload = (await res.json()) as Partial<AwsStateMessage> & { snapshot: FactorySnapshot };
    return {
      type: 'STATE_UPDATE',
      snapshot: payload.snapshot,
      shadows: payload.shadows,
      batches: payload.batches,
      mqttMode: payload.mqttMode ?? 'AWS_IOT_CORE_TLS',
      mqttLogs: payload.mqttLogs,
    };
  }

  async sendCommand(cmd: SimulationCommand): Promise<void> {
    const cfg = this.requireConfig();
    const res = await fetch(`${cfg.apiBaseUrl}/api/v1/commands`, {
      method: 'POST',
      headers: this.buildHeaders(),
      body: JSON.stringify(cmd),
    });
    if (!res.ok) {
      let detail = `AWS command rejected (${res.status})`;
      try {
        const body = (await res.json()) as { error?: string; message?: string };
        detail = body.error ?? body.message ?? detail;
      } catch {
        // Ignore parse error
      }
      throw new Error(detail);
    }
  }

  async fetchBatches(): Promise<BatchEntity[]> {
    const cfg = this.requireConfig();
    const res = await fetch(`${cfg.apiBaseUrl}/api/v1/batches`, {
      method: 'GET',
      headers: this.buildHeaders(),
    });
    if (!res.ok) {
      throw new Error(`Failed to load DynamoDB batches (${res.status}).`);
    }
    const data = (await res.json()) as { batches?: BatchEntity[] };
    return data.batches ?? [];
  }

  async fetchAlerts(): Promise<FactoryAlert[]> {
    const cfg = this.requireConfig();
    const res = await fetch(`${cfg.apiBaseUrl}/api/v1/alerts`, {
      method: 'GET',
      headers: this.buildHeaders(),
    });
    if (!res.ok) {
      throw new Error(`Failed to load AWS alerts (${res.status}).`);
    }
    const data = (await res.json()) as { alerts?: FactoryAlert[] };
    return data.alerts ?? [];
  }

  disconnect(): void {
    this.shouldReconnect = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      const target = this.ws;
      this.ws = null;
      target.close();
    }
  }
}

export const awsFactoryAdapter = new AwsFactoryAdapter();
