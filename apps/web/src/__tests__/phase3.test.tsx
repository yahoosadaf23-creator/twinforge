import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { useFactoryStore } from '../store/useFactoryStore';
import { AdminDashboardPage } from '../dashboards/AdminDashboardPage';
import { AdminMachinesPage } from '../admin/AdminMachinesPage';
import { AdminAlertsPage } from '../admin/AdminAlertsPage';
import { AdminLoginPage } from '../admin/AdminLoginPage';
import { AdminInventoryPage } from '../admin/AdminInventoryPage';
import { UserLoginPage } from '../pages/UserLoginPage';
import { RoleGuard } from '../components/RoleGuard';

describe('TwinForge Phase 3 Admin Panel, Dual Login & RBAC', () => {
  beforeEach(() => {
    useFactoryStore.getState().resetSimulation();
    useFactoryStore.getState().loginUser('admin', 'ADMIN');
  });

  it('provides separate User (/login) and Admin (/admin/login) portals with role enforcement', () => {
    render(
      <MemoryRouter>
        <UserLoginPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /use viewer/i }));
    expect(useFactoryStore.getState().userSession.role).toBe('VIEWER');

    // Viewer cannot control machines
    render(
      <MemoryRouter>
        <AdminMachinesPage />
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: /stop conveyor/i })).toBeDisabled();

    // Viewer is blocked by Admin RoleGuard
    render(
      <MemoryRouter>
        <RoleGuard allowedRoles={['ADMIN']} redirectTo="/admin/login">
          <div>Secret Admin Content</div>
        </RoleGuard>
      </MemoryRouter>
    );
    expect(screen.getByText('Restricted Access')).toBeInTheDocument();

    // Admin portal accepts Admin credentials
    render(
      <MemoryRouter>
        <AdminLoginPage />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: /use admin/i }));
    expect(useFactoryStore.getState().userSession.role).toBe('ADMIN');
  });

  it('injects and clears faults on AdminAlertsPage and updates machine states', () => {
    render(
      <MemoryRouter>
        <AdminAlertsPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByText('Simulate Conveyor Jam'));
    expect(useFactoryStore.getState().conveyor.status).toBe('FAULT');

    fireEvent.click(screen.getByText('Simulate Scanner Failure'));
    expect(useFactoryStore.getState().scanner.status).toBe('FAULT');

    fireEvent.click(screen.getByRole('button', { name: /repair & clear all faults/i }));
    expect(useFactoryStore.getState().conveyor.status).toBe('RUNNING');
    expect(useFactoryStore.getState().scanner.status).toBe('RUNNING');
  });

  it('renders live KPIs and colour-wise inventory on Dashboard and Inventory pages', () => {
    useFactoryStore.getState().generateBox('RED');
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
});
