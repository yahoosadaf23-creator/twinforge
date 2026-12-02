import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TopNavBar } from './components/TopNavBar';
import { FactoryPage } from './pages/FactoryPage';
import { AdminLayout } from './admin/AdminLayout';
import { AdminSectionPreview } from './pages/AdminPages';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-navy-950 text-slate-100">
        <TopNavBar />
        <Routes>
          <Route path="/" element={<Navigate to="/factory" replace />} />
          <Route path="/factory" element={<FactoryPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route
              path="login"
              element={
                <AdminSectionPreview
                  title="Authentication & Roles"
                  subtitle="Mock RBAC login (Admin, Operator, Viewer) in Phase 3; Amazon Cognito in Phase 6."
                  plannedPhase="PHASE 3 / PHASE 6"
                />
              }
            />
            <Route
              path="dashboard"
              element={
                <AdminSectionPreview
                  title="Operations Dashboard"
                  subtitle="Factory KPIs, colour-wise inventory overview, sorting accuracy, and live machine health."
                  plannedPhase="PHASE 3"
                />
              }
            />
            <Route
              path="machines"
              element={
                <AdminSectionPreview
                  title="Machine Control Center"
                  subtitle="Conveyor speed/power, RGB scanner controls, automated loader telemetry, and spawn rates."
                  plannedPhase="PHASE 3"
                />
              }
            />
            <Route
              path="truck"
              element={
                <AdminSectionPreview
                  title="Autonomous Truck Management"
                  subtitle="Manual/Auto mode, load capacity, charging thresholds, A* path inspection, and dispatch."
                  plannedPhase="PHASE 2 & 3"
                />
              }
            />
            <Route
              path="inventory"
              element={
                <AdminSectionPreview
                  title="Colour Zone Inventory & Delivery History"
                  subtitle="Red, Blue, Green, and Yellow storage zone counts, capacities, and delivery logs."
                  plannedPhase="PHASE 3"
                />
              }
            />
            <Route
              path="alerts"
              element={
                <AdminSectionPreview
                  title="Fault Injection & Alert Resolution"
                  subtitle="Simulate conveyor jams, scanner failures, low battery, and blocked A* aisles."
                  plannedPhase="PHASE 3"
                />
              }
            />
            <Route
              path="analytics"
              element={
                <AdminSectionPreview
                  title="Factory Telemetry Analytics"
                  subtitle="Recharts trends for throughput, sorting accuracy, delivery times, and energy usage."
                  plannedPhase="PHASE 3"
                />
              }
            />
            <Route
              path="settings"
              element={
                <AdminSectionPreview
                  title="Simulation & TwinMaker Settings"
                  subtitle="Configure seeded RNG, box colour distribution, and Local vs AWS TwinMaker mode."
                  plannedPhase="PHASE 3 / PHASE 5"
                />
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/factory" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
};

export default App;
