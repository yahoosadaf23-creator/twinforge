import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FactorySnapshot } from '@twinforge/shared-types';
import { SimulationToolbar } from '../components/SimulationToolbar';
import { ObjectInspectorPanel } from '../components/ObjectInspectorPanel';
import { TopNavBar } from '../components/TopNavBar';
import { useFactoryStore } from '../store/useFactoryStore';
import { awsFactoryAdapter } from '../services/factoryAdapter';

describe('TwinForge Phase 5 AWS-Only UI Components', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_BASE_URL', '');
    vi.stubEnv('VITE_WS_URL', '');
    vi.stubEnv('VITE_COGNITO_REGION', '');
    vi.stubEnv('VITE_COGNITO_USER_POOL_ID', '');
    vi.stubEnv('VITE_COGNITO_CLIENT_ID', '');
    useFactoryStore.getState().logoutUser();
    useFactoryStore.setState({
      dataSourceMode: 'AWS_DISCONNECTED',
      awsStatus: 'DISCONNECTED',
      awsError: null,
      runState: 'IDLE',
      boxes: [],
      selectedEntity: null,
    });
  });

  it('displays AWS DISCONNECTED by default with no fake LOCAL SIMULATION mode', () => {
    render(
      <MemoryRouter>
        <TopNavBar />
      </MemoryRouter>
    );
    expect(screen.getByText('TWINFORGE')).toBeInTheDocument();
    expect(screen.getByText(/AWS DISCONNECTED/i)).toBeInTheDocument();
    expect(screen.queryByText('LOCAL SIMULATION')).not.toBeInTheDocument();
  });

  it('blocks local simulation execution when AWS is disconnected and forwards commands when AWS connected', async () => {
    const sendSpy = vi.spyOn(awsFactoryAdapter, 'sendCommand').mockResolvedValue(undefined);
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.twinforge.example.com');
    vi.stubEnv('VITE_WS_URL', 'wss://ws.twinforge.example.com');

    render(<SimulationToolbar />);

    // Unauthenticated + disconnected: clicking Start must not flip runState locally
    fireEvent.click(screen.getByRole('button', { name: /start/i }));
    expect(useFactoryStore.getState().runState).toBe('IDLE');
    expect(sendSpy).not.toHaveBeenCalled();

    // When authenticated via Cognito and AWS_CONNECTED, Start & Generate Box forward to API Gateway
    useFactoryStore.setState({
      dataSourceMode: 'AWS_CONNECTED',
      awsStatus: 'CONNECTED',
      userSession: {
        username: 'operator.aws',
        role: 'OPERATOR',
        authProvider: 'COGNITO',
        idToken: 'mock.jwt.token',
        authenticated: true,
      },
    });

    fireEvent.click(screen.getByRole('button', { name: /start/i }));
    fireEvent.click(screen.getByRole('button', { name: /generate box/i }));

    await waitFor(() => {
      expect(sendSpy).toHaveBeenCalledWith({ type: 'SIM_START' });
      expect(sendSpy).toHaveBeenCalledWith({ type: 'BOX_GENERATE', color: undefined });
    });

    sendSpy.mockRestore();
    vi.unstubAllEnvs();
  });

  it('renders live AWS-hydrated properties in ObjectInspectorPanel when an entity is selected', () => {
    const baseState = useFactoryStore.getState();
    const snapshot = {
      runState: 'RUNNING',
      speedMultiplier: 1,
      simTimeSec: 12,
      seed: 202604,
      autoSpawnEnabled: true,
      spawnIntervalSec: 3.5,
      colorDistribution: baseState.colorDistribution,
      conveyor: baseState.conveyor,
      scanner: baseState.scanner,
      loader: baseState.loader,
      truck: { ...baseState.truck, batteryPct: 87.5 },
      zones: baseState.zones,
      chargingStation: baseState.chargingStation,
      controlStation: baseState.controlStation,
      boxes: [],
      obstacles: baseState.obstacles,
      deliveryHistory: [],
      telemetryHistory: [],
      alerts: [],
      metrics: baseState.metrics,
    } as FactorySnapshot;

    useFactoryStore.getState().applyAwsStateUpdate({
      type: 'STATE_UPDATE',
      snapshot,
      mqttMode: 'AWS_IOT_CORE_TLS',
    });
    useFactoryStore.getState().selectEntity({ kind: 'TRUCK', id: 'agv-truck-01' });

    render(<ObjectInspectorPanel />);
    expect(screen.getByText('AGV-Titan 01')).toBeInTheDocument();
    expect(screen.getByText('87.5%')).toBeInTheDocument();
  });

  it('supports offline LOCAL SIMULATION mode for offline live demos without claiming AWS connectivity', () => {
    useFactoryStore.getState().enterLocalDemo('OPERATOR');

    render(
      <MemoryRouter>
        <TopNavBar />
        <SimulationToolbar />
      </MemoryRouter>
    );

    expect(screen.getByText('LOCAL SIMULATION')).toBeInTheDocument();
    expect(screen.queryByText('AWS CONNECTED')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /start/i }));
    fireEvent.click(screen.getByRole('button', { name: /generate box/i }));
    useFactoryStore.getState().stepSimulation(0.5);

    const state = useFactoryStore.getState();
    expect(state.runState).toBe('RUNNING');
    expect(state.boxes.length).toBeGreaterThanOrEqual(1);
    expect(state.simTimeSec).toBeGreaterThan(0);
  });
});
