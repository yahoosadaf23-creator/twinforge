import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FactorySnapshot } from '@twinforge/shared-types';
import { useFactoryStore } from '../store/useFactoryStore';
import { awsFactoryAdapter } from '../services/factoryAdapter';
import { AdminDashboardPage } from '../dashboards/AdminDashboardPage';
import { AdminMachinesPage } from '../admin/AdminMachinesPage';
import { AdminAlertsPage } from '../admin/AdminAlertsPage';
import { AdminLoginPage } from '../admin/AdminLoginPage';
import { AdminInventoryPage } from '../admin/AdminInventoryPage';
import { UserLoginPage } from '../pages/UserLoginPage';
import { RoleGuard } from '../components/RoleGuard';

describe('TwinForge Phase 5 Cognito RBAC & AWS-Backed Admin Console', () => {
  beforeEach(() => {
    useFactoryStore.getState().logoutUser();
    vi.unstubAllEnvs();
  });

  it('requires Amazon Cognito and removes all hardcoded demo credentials / quick-login bypasses', () => {
    vi.stubEnv('VITE_COGNITO_REGION', '');
    vi.stubEnv('VITE_COGNITO_USER_POOL_ID', '');
    vi.stubEnv('VITE_COGNITO_CLIENT_ID', '');

    render(
      <MemoryRouter>
        <UserLoginPage />
        <AdminLoginPage />
      </MemoryRouter>
    );

    expect(screen.queryByRole('button', { name: /use admin/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /use viewer/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/admin123/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Cognito Configuration Required/i).length).toBe(2);
  });

  it('enforces RoleGuard for unauthenticated and VIEWER sessions', () => {
    const first = render(
      <MemoryRouter>
        <RoleGuard allowedRoles={['ADMIN']} redirectTo="/admin/login">
          <div>Secret Admin Content</div>
        </RoleGuard>
      </MemoryRouter>
    );
    expect(screen.queryByText('Secret Admin Content')).not.toBeInTheDocument();
    first.unmount();

    act(() => {
      useFactoryStore.setState({
        userSession: {
          username: 'viewer.cognito',
          role: 'VIEWER',
          authProvider: 'COGNITO',
          idToken: 'token',
          authenticated: true,
        },
      });
    });

    render(
      <MemoryRouter>
        <AdminMachinesPage />
        <RoleGuard allowedRoles={['ADMIN']} redirectTo="/admin/login">
          <div>Secret Admin Content</div>
        </RoleGuard>
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: /stop conveyor|start conveyor/i })).toBeDisabled();
    expect(screen.getByText('Restricted Access')).toBeInTheDocument();
  });

  it('forwards fault injection commands from AdminAlertsPage to AWS API Gateway when ADMIN is authenticated', async () => {
    const sendSpy = vi.spyOn(awsFactoryAdapter, 'sendCommand').mockResolvedValue(undefined);
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.twinforge.example.com');
    vi.stubEnv('VITE_WS_URL', 'wss://ws.twinforge.example.com');

    useFactoryStore.setState({
      dataSourceMode: 'AWS_CONNECTED',
      awsStatus: 'CONNECTED',
      userSession: {
        username: 'admin.cognito',
        role: 'ADMIN',
        authProvider: 'COGNITO',
        idToken: 'admin.jwt.token',
        authenticated: true,
      },
    });

    render(
      <MemoryRouter>
        <AdminAlertsPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByText('Simulate Conveyor Jam'));
    fireEvent.click(screen.getByRole('button', { name: /repair & clear all faults/i }));

    await waitFor(() => {
      expect(sendSpy).toHaveBeenCalledWith({ type: 'FAULT_INJECT', fault: 'CONVEYOR_JAM' });
      expect(sendSpy).toHaveBeenCalledWith({ type: 'FAULT_CLEAR_ALL' });
    });

    sendSpy.mockRestore();
  });

  it('renders AWS-hydrated KPIs and inventory on Dashboard and Inventory pages', () => {
    const base = useFactoryStore.getState();
    const snapshot = {
      runState: 'RUNNING',
      speedMultiplier: 1,
      simTimeSec: 25,
      seed: 202604,
      autoSpawnEnabled: true,
      spawnIntervalSec: 3.5,
      colorDistribution: base.colorDistribution,
      conveyor: base.conveyor,
      scanner: base.scanner,
      loader: base.loader,
      truck: base.truck,
      zones: base.zones,
      chargingStation: base.chargingStation,
      controlStation: base.controlStation,
      boxes: [
        {
          id: 'BOX-0001',
          trueColor: 'RED',
          detectedColor: 'RED',
          sampledRgb: { r: 225, g: 52, b: 52 },
          confidence: 0.96,
          weightKg: 12,
          createdAt: Date.now(),
          createdSimSec: 1,
          position: { x: 0, y: 1, z: -9 },
          conveyorProgress: 0.5,
          status: 'SCANNED',
          destinationZone: 'RED_ZONE',
          rescanAttempts: 0,
        },
      ],
      obstacles: base.obstacles,
      deliveryHistory: [],
      telemetryHistory: [],
      alerts: [],
      metrics: { ...base.metrics, totalGenerated: 1, totalSorted: 1 },
    } as FactorySnapshot;

    useFactoryStore.getState().applyAwsStateUpdate({
      type: 'STATE_UPDATE',
      snapshot,
    });

    render(
      <MemoryRouter>
        <AdminDashboardPage />
        <AdminInventoryPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Operations Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Colour-Wise Inventory & Delivery History')).toBeInTheDocument();
    expect(screen.getByText('BOX-0001')).toBeInTheDocument();
  });

  it('allows launching explicit Offline Local Simulation Demo with RBAC separation', () => {
    render(
      <MemoryRouter>
        <UserLoginPage />
        <AdminLoginPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('button', { name: /Launch Local Simulation \(Operator\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Launch Local Simulation \(Viewer\)/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Launch Local Simulation \(Admin\)/i }));

    const session = useFactoryStore.getState().userSession;
    expect(session.authenticated).toBe(true);
    expect(session.authProvider).toBe('LOCAL_DEMO');
    expect(session.role).toBe('ADMIN');
    expect(useFactoryStore.getState().dataSourceMode).toBe('LOCAL_MOCK');
  });
});
