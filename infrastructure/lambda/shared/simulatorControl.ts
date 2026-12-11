import type { SimulationCommand } from '@twinforge/shared-types';
import type { DynamoDbPort, LambdaInvokePort } from './awsClients';

export const SIMULATOR_LEASE_KEY = 'simulator-lease';
export const SIMULATOR_COMMAND_PREFIX = 'cmd-';

export interface SimulatorLeaseRecord extends Record<string, unknown> {
  configKey: string;
  ownerId: string;
  expiresAtMs: number;
  updatedAtMs: number;
}

export interface QueuedCommandRecord extends Record<string, unknown> {
  configKey: string;
  type: 'SIM_COMMAND';
  command: SimulationCommand;
  createdAtMs: number;
  ttlEpochSec?: number;
}

export async function isSimulatorLeaseActive(
  ddb: DynamoDbPort,
  configTable: string,
  nowMs = Date.now()
): Promise<boolean> {
  const lease = await ddb.getItem<SimulatorLeaseRecord>(configTable, {
    configKey: SIMULATOR_LEASE_KEY,
  });
  return Boolean(lease && Number(lease.expiresAtMs ?? 0) > nowMs);
}

export async function enqueueSimulatorCommand(
  ddb: DynamoDbPort,
  configTable: string,
  command: SimulationCommand
): Promise<string> {
  const now = Date.now();
  const configKey = `${SIMULATOR_COMMAND_PREFIX}${now}-${Math.random().toString(36).slice(2, 8)}`;
  await ddb.putItem(configTable, {
    configKey,
    type: 'SIM_COMMAND',
    command,
    createdAtMs: now,
    ttlEpochSec: Math.floor(now / 1000) + 3600,
  });
  return configKey;
}

export async function wakeSimulatorIfIdle(params: {
  ddb: DynamoDbPort;
  runner?: LambdaInvokePort;
  configTable: string;
  runnerFunctionName?: string;
  reason: string;
  forceWake?: boolean;
}): Promise<boolean> {
  const { ddb, runner, configTable, runnerFunctionName, reason, forceWake = false } = params;
  if (!runner || !runnerFunctionName) {
    return false;
  }

  if (!forceWake && (await isSimulatorLeaseActive(ddb, configTable))) {
    return false;
  }

  await runner.invokeAsync(runnerFunctionName, { reason });
  return true;
}
