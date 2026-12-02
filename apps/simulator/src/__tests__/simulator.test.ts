import { afterEach, describe, expect, it } from 'vitest';
import { TwinForgeSimulatorService } from '../server';

describe('TwinForge Backend Simulator & MQTT Device Shadows', () => {
  let service: TwinForgeSimulatorService | null = null;

  afterEach(async () => {
    if (service) {
      await service.stop();
      service = null;
    }
  });

  it('starts HTTP/WS service, executes commands, and reconciles Device Shadows', async () => {
    service = new TwinForgeSimulatorService({ port: 0, telemetryIntervalMs: 100 });
    const port = await service.start();
    const baseUrl = `http://127.0.0.1:${port}`;

    const healthRes = await fetch(`${baseUrl}/health`);
    expect(healthRes.status).toBe(200);
    const health = (await healthRes.json()) as { ok: boolean; mqttMode: string };
    expect(health.ok).toBe(true);
    expect(health.mqttMode).toBe('LOCAL_IN_MEMORY_BUS');

    // Update desired shadow state for conveyor speed
    const shadowRes = await fetch(`${baseUrl}/api/v1/shadows/conveyor-main/desired`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ speedMetersPerSec: 3.6 }),
    });
    expect(shadowRes.status).toBe(200);
    const shadowData = (await shadowRes.json()) as {
      ok: boolean;
      shadow: { desired: { speedMetersPerSec: number }; reported: { speedMetersPerSec: number } };
    };
    expect(shadowData.shadow.desired.speedMetersPerSec).toBe(3.6);
    expect(shadowData.shadow.reported.speedMetersPerSec).toBe(3.6);

    // Trigger simulation start + box generation via REST command
    await fetch(`${baseUrl}/api/v1/commands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'SIM_START' }),
    });
    await fetch(`${baseUrl}/api/v1/commands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'BOX_GENERATE', color: 'GREEN' }),
    });

    const snapRes = await fetch(`${baseUrl}/api/v1/snapshot`);
    const snapJson = (await snapRes.json()) as {
      snapshot: { runState: string; metrics: { totalGenerated: number } };
      mqttLogs: Array<{ topic: string }>;
    };
    expect(snapJson.snapshot.runState).toBe('RUNNING');
    expect(snapJson.snapshot.metrics.totalGenerated).toBeGreaterThanOrEqual(1);
    expect(snapJson.mqttLogs.some((l) => l.topic.includes('shadow'))).toBe(true);
  });
});
