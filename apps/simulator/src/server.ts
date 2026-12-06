import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import type { SimulationCommand } from '@twinforge/shared-types';
import { FactorySimulationEngine } from '@twinforge/sim-engine';
import { MqttBridge, type MqttBridgeOptions } from './mqtt/mqttBridge';
import { DeviceShadowManager, type ShadowThingName } from './mqtt/shadowStore';
import { TelemetryPublisher } from './telemetry/telemetryPublisher';

export interface SimulatorServiceOptions {
  port?: number;
  mqttOptions?: MqttBridgeOptions;
  mqttBrokerUrl?: string;
  telemetryIntervalMs?: number;
}

export class TwinForgeSimulatorService {
  readonly engine = new FactorySimulationEngine();
  readonly mqtt: MqttBridge;
  readonly shadows: DeviceShadowManager;
  readonly telemetry: TelemetryPublisher;

  private server: http.Server;
  private wss: WebSocketServer;
  private simTimer: NodeJS.Timeout | null = null;
  private wsBroadcastTick = 0;

  constructor(private readonly options: SimulatorServiceOptions = {}) {
    this.mqtt = new MqttBridge(
      options.mqttOptions ?? { brokerUrl: options.mqttBrokerUrl }
    );
    this.shadows = new DeviceShadowManager(this.engine.getSnapshot());
    this.telemetry = new TelemetryPublisher(
      this.engine,
      this.mqtt,
      this.shadows,
      options.telemetryIntervalMs ?? 200
    );

    // Subscribe to MQTT command & shadow delta topics
    this.mqtt.subscribe('twinforge/commands/+', (_topic, payload) => {
      if (payload && typeof payload.type === 'string') {
        this.executeCommand(payload as unknown as SimulationCommand);
      }
    });

    this.mqtt.onConnect(() => {
      this.telemetry.publishSnapshotNow();
    });

    this.mqtt.subscribe('$aws/things/+/shadow/update/delta', (topic, payload) => {
      const parts = topic.split('/');
      const thingName = parts[2] as ShadowThingName;
      if (thingName && payload && typeof payload.state === 'object' && payload.state) {
        const { commands } = this.shadows.updateDesired(
          thingName,
          payload.state as Record<string, unknown>,
          this.engine.getSnapshot()
        );
        for (const cmd of commands) {
          this.engine.applyCommand(cmd);
        }
        this.shadows.reconcileReported(this.engine.getSnapshot());
      }
    });

    this.server = http.createServer((req, res) => this.handleHttp(req, res));
    this.wss = new WebSocketServer({ server: this.server, path: '/ws' });
    this.wss.on('connection', (ws) => {
      ws.send(JSON.stringify(this.buildStateMessage()));
    });
  }

  private buildStateMessage() {
    return {
      type: 'STATE_UPDATE',
      snapshot: this.engine.getSnapshot(),
      shadows: this.shadows.getAll(),
      mqttMode: this.mqtt.mode,
      mqttLogs: this.mqtt.getLogs().slice(0, 25),
    };
  }

  private broadcastState(): void {
    const payload = JSON.stringify(this.buildStateMessage());
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  executeCommand(cmd: SimulationCommand): void {
    // Sync relevant desired shadow keys before applying to engine
    if (cmd.type === 'CONVEYOR_SET_SPEED') {
      this.shadows.updateDesired('conveyor-main', { speedMetersPerSec: cmd.speed }, this.engine.getSnapshot());
    } else if (cmd.type === 'TRUCK_SET_MODE') {
      this.shadows.updateDesired('agv-truck-01', { mode: cmd.mode }, this.engine.getSnapshot());
    } else if (cmd.type === 'TRUCK_SET_CAPACITY') {
      this.shadows.updateDesired('agv-truck-01', { loadCapacity: cmd.capacity }, this.engine.getSnapshot());
    }

    this.engine.applyCommand(cmd);
    this.shadows.reconcileReported(this.engine.getSnapshot());
    this.telemetry.publishSnapshotNow();
    this.broadcastState();
  }

  private handleHttp(req: http.IncomingMessage, res: http.ServerResponse): void {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = req.url ?? '/';

    if (req.method === 'GET' && url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          service: 'twinforge-simulator',
          mqttMode: this.mqtt.mode,
          runState: this.engine.getSnapshot().runState,
        })
      );
      return;
    }

    if (req.method === 'GET' && url === '/api/v1/snapshot') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(this.buildStateMessage()));
      return;
    }

    if (req.method === 'GET' && url === '/api/v1/shadows') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ shadows: this.shadows.getAll(), mqttMode: this.mqtt.mode }));
      return;
    }

    if (req.method === 'POST' && url === '/api/v1/commands') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          const cmd = JSON.parse(body) as SimulationCommand;
          this.executeCommand(cmd);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, snapshot: this.engine.getSnapshot() }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: (err as Error).message }));
        }
      });
      return;
    }

    if (req.method === 'POST' && url.startsWith('/api/v1/shadows/') && url.endsWith('/desired')) {
      const thingName = url.split('/')[4] as ShadowThingName;
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          const desiredPatch = JSON.parse(body) as Record<string, unknown>;
          const { commands } = this.shadows.updateDesired(
            thingName,
            desiredPatch,
            this.engine.getSnapshot()
          );
          this.mqtt.publish(`$aws/things/${thingName}/shadow/update`, {
            state: { desired: desiredPatch },
          });
          for (const cmd of commands) {
            this.engine.applyCommand(cmd);
          }
          this.shadows.reconcileReported(this.engine.getSnapshot());
          this.broadcastState();
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, shadow: this.shadows.get(thingName) }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: (err as Error).message }));
        }
      });
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not Found' }));
  }

  async start(): Promise<number> {
    const port = this.options.port ?? Number(process.env.PORT ?? 4000);
    await new Promise<void>((resolve) => {
      this.server.listen(port, '127.0.0.1', () => resolve());
    });

    this.simTimer = setInterval(() => {
      this.engine.step(0.05);
      this.telemetry.tick();
      this.wsBroadcastTick += 1;
      // Broadcast to WebSocket clients at ~10 Hz while running
      if (this.engine.getSnapshot().runState === 'RUNNING' && this.wsBroadcastTick % 2 === 0) {
        this.broadcastState();
      }
    }, 50);

    const address = this.server.address();
    return typeof address === 'object' && address ? address.port : port;
  }

  async stop(): Promise<void> {
    if (this.simTimer) {
      clearInterval(this.simTimer);
      this.simTimer = null;
    }
    this.telemetry.dispose();
    this.mqtt.close();
    await new Promise<void>((resolve) => {
      this.wss.close(() => {
        this.server.close(() => resolve());
      });
    });
  }
}
