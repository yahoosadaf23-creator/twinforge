import { act, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { SimulationToolbar } from '../components/SimulationToolbar';
import { ObjectInspectorPanel } from '../components/ObjectInspectorPanel';
import { TopNavBar } from '../components/TopNavBar';
import { useFactoryStore } from '../store/useFactoryStore';

describe('TwinForge Phase 1 UI Components', () => {
  beforeEach(() => {
    useFactoryStore.getState().resetSimulation();
  });

  it('displays LOCAL SIMULATION mode honestly in TopNavBar', () => {
    render(
      <MemoryRouter>
        <TopNavBar />
      </MemoryRouter>
    );
    expect(screen.getByText('TWINFORGE')).toBeInTheDocument();
    expect(screen.getByText('LOCAL SIMULATION')).toBeInTheDocument();
  });

  it('switches Start -> Pause -> Resume and generates boxes via SimulationToolbar', () => {
    render(<SimulationToolbar />);

    fireEvent.click(screen.getByRole('button', { name: /start/i }));
    expect(useFactoryStore.getState().runState).toBe('RUNNING');
    expect(screen.getByRole('button', { name: /pause/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /pause/i }));
    expect(useFactoryStore.getState().runState).toBe('PAUSED');
    expect(screen.getByRole('button', { name: /resume/i })).toBeInTheDocument();

    // Advance conveyor slightly so the intake clears for the next box
    act(() => {
      useFactoryStore.getState().resumeSimulation();
      for (let i = 0; i < 20; i++) {
        useFactoryStore.getState().stepSimulation(0.05);
      }
    });

    fireEvent.click(screen.getByRole('button', { name: /generate box/i }));
    expect(useFactoryStore.getState().boxes.length).toBeGreaterThanOrEqual(2);
  });

  it('shows live properties in ObjectInspectorPanel when an entity is selected', () => {
    useFactoryStore.getState().selectEntity({ kind: 'TRUCK', id: 'agv-truck-01' });
    render(<ObjectInspectorPanel />);

    expect(screen.getByText('AGV-Titan 01')).toBeInTheDocument();
    expect(screen.getByText('Battery')).toBeInTheDocument();
    expect(screen.getByText('94.0%')).toBeInTheDocument();
  });
});
