import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TopNavBar } from './components/TopNavBar';
import { RoleGuard } from './components/RoleGuard';
import { FactoryPage } from './pages/FactoryPage';
import { UserLoginPage } from './pages/UserLoginPage';
import { AdminLayout } from './admin/AdminLayout';
import { AdminDashboardPage } from './dashboards/AdminDashboardPage';
import { AdminAnalyticsPage } from './dashboards/AdminAnalyticsPage';
import { AdminMachinesPage } from './admin/AdminMachinesPage';
import { AdminTruckPage } from './admin/AdminTruckPage';
import { AdminInventoryPage } from './admin/AdminInventoryPage';
import { AdminAlertsPage } from './admin/AdminAlertsPage';
import { AdminSettingsPage } from './admin/AdminSettingsPage';
import { AdminLoginPage } from './admin/AdminLoginPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F4F7FB] text-[#172B4D]">
        <TopNavBar />
        <Routes>
          <Route path="/" element={<Navigate to="/factory" replace />} />
          <Route path="/login" element={<UserLoginPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />

          <Route
            path="/factory"
            element={
              <RoleGuard allowedRoles={['ADMIN', 'OPERATOR', 'VIEWER']} redirectTo="/login">
                <FactoryPage />
              </RoleGuard>
            }
          />

          <Route
            path="/admin"
            element={
              <RoleGuard allowedRoles={['ADMIN', 'OPERATOR']} redirectTo="/admin/login">
                <AdminLayout />
              </RoleGuard>
            }
          >
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="machines" element={<AdminMachinesPage />} />
            <Route path="truck" element={<AdminTruckPage />} />
            <Route path="inventory" element={<AdminInventoryPage />} />
            <Route path="alerts" element={<AdminAlertsPage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
            <Route
              path="settings"
              element={
                <RoleGuard allowedRoles={['ADMIN']} redirectTo="/admin/login">
                  <AdminSettingsPage />
                </RoleGuard>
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
