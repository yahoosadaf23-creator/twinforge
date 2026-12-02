import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { useFactoryStore } from '../store/useFactoryStore';
import { AdminDashboardPage } from '../dashboards/AdminDashboardPage';
import { AdminMachinesPage } from '../admin/AdminMachinesPage';
import { AdminAlertsPage } from '../admin/AdminAlertsPage';
import { AdminLoginPage } from '../admin/AdminLoginPage';
import { AdminInventoryPage } from '../admin/AdminInventoryPage';

describe('TwinForge Phase 3 Admin Panel & RBAC', () => {
  beforeEach(() => {
    useFactoryStore.getState().resetSimulation();
    useFactoryStore.getState().loginUser('admin', 'ADMIN');
  });

  it('enforces role-based permissions when switching to VIEWER vs ADMIN', () => {
    render(
      <MemoryRouter>
        <AdminLoginPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /use viewer/i }));
    expect(useFactoryStore.getState().userSession.role).toBe('VIEWER');

    render(
      <MemoryRouter>
        <AdminMachinesPage />
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: /stop conveyor/i })).toBeDisabled();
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
