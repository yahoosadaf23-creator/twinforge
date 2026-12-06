import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TopNavBar } from './components/TopNavBar';
import { RoleGuard } from './components/RoleGuard';
import { UserLoginPage } from './pages/UserLoginPage';
import { AdminLoginPage } from './admin/AdminLoginPage';

const FactoryPage = lazy(() =>
  import('./pages/FactoryPage').then((m) => ({ default: m.FactoryPage }))
);
const AdminLayout = lazy(() =>
  import('./admin/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const AdminDashboardPage = lazy(() =>
  import('./dashboards/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminAnalyticsPage = lazy(() =>
  import('./dashboards/AdminAnalyticsPage').then((m) => ({ default: m.AdminAnalyticsPage }))
);
const AdminMachinesPage = lazy(() =>
  import('./admin/AdminMachinesPage').then((m) => ({ default: m.AdminMachinesPage }))
);
const AdminTruckPage = lazy(() =>
  import('./admin/AdminTruckPage').then((m) => ({ default: m.AdminTruckPage }))
);
const AdminInventoryPage = lazy(() =>
  import('./admin/AdminInventoryPage').then((m) => ({ default: m.AdminInventoryPage }))
);
const AdminAlertsPage = lazy(() =>
  import('./admin/AdminAlertsPage').then((m) => ({ default: m.AdminAlertsPage }))
);
const AdminSettingsPage = lazy(() =>
  import('./admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage }))
);

const RouteLoader: React.FC = () => (
  <div className="flex flex-1 items-center justify-center bg-[#F4F7FB] text-xs font-semibold text-[#64748B]">
    Loading TwinForge workspace...
  </div>
);

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F4F7FB] text-[#172B4D]">
        <TopNavBar />
        <Suspense fallback={<RouteLoader />}>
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
        </Suspense>
      </div>
    </BrowserRouter>
  );
};

export default App;
