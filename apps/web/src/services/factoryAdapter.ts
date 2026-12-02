import type {
  DataSourceMode,
  ZoneId,
} from '@twinforge/shared-types';

export interface TelemetryEvent {
  timestamp: number;
  source: string;
  eventType: string;
  payload: Record<string, unknown>;
}

/**
 * Adapter boundary separating local simulation mode from AWS-connected mode.
 * Phase 1 uses LocalFactoryAdapter exclusively; Phase 5 introduces AwsFactoryAdapter.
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
    // Executed locally by Zustand simulation store in Phase 1
    return Promise.resolve();
  }

  async sendTruckCommand(
    _command: string,
    _destination?: ZoneId | 'LOADING_DOCK' | 'CHARGING_STATION'
  ): Promise<void> {
    // Executed locally by Zustand simulation store in Phase 1
    return Promise.resolve();
  }

  getRecentEvents(): TelemetryEvent[] {
    return this.events;
  }
}

export const localFactoryAdapter = new LocalFactoryAdapter();
