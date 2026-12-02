import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TopNavBar } from './components/TopNavBar';
import { FactoryPage } from './pages/FactoryPage';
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
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-navy-950 text-slate-100">
        <TopNavBar />
        <Routes>
          <Route path="/" element={<Navigate to="/factory" replace />} />
          <Route path="/factory" element={<FactoryPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="login" element={<AdminLoginPage />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="machines" element={<AdminMachinesPage />} />
            <Route path="truck" element={<AdminTruckPage />} />
            <Route path="inventory" element={<AdminInventoryPage />} />
            <Route path="alerts" element={<AdminAlertsPage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/factory" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
};

export default App;
