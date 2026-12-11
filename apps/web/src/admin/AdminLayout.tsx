import React, { useEffect } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Cpu,
  LayoutDashboard,
  LogIn,
  Package,
  Settings,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useFactoryStore } from '../store/useFactoryStore';

const ADMIN_LINKS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/machines', label: 'Machines', icon: Cpu },
  { to: '/admin/truck', label: 'Autonomous Truck', icon: Truck },
  { to: '/admin/inventory', label: 'Inventory', icon: Package },
  { to: '/admin/alerts', label: 'Alerts & Faults', icon: AlertTriangle },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
  { to: '/admin/login', label: 'Auth / Roles', icon: LogIn },
];

export const AdminLayout: React.FC = () => {
  const alerts = useFactoryStore((s) => s.alerts);
  const userSession = useFactoryStore((s) => s.userSession);
  const dataSourceMode = useFactoryStore((s) => s.dataSourceMode);
  const runState = useFactoryStore((s) => s.runState);
  const awsStatus = useFactoryStore((s) => s.awsStatus);
  const connectAwsCloud = useFactoryStore((s) => s.connectAwsCloud);
  const stepSimulation = useFactoryStore((s) => s.stepSimulation);

  const unresolvedCount = alerts.filter((a) => !a.resolved && a.severity !== 'INFO').length;

  useEffect(() => {
    if (
      userSession.authenticated &&
      userSession.authProvider === 'COGNITO' &&
      dataSourceMode !== 'LOCAL_MOCK' &&
      awsStatus === 'DISCONNECTED'
    ) {
      connectAwsCloud();
    }
  }, [userSession.authenticated, userSession.authProvider, dataSourceMode, awsStatus, connectAwsCloud]);

  useEffect(() => {
    if (dataSourceMode !== 'LOCAL_MOCK' || runState !== 'RUNNING') {
      return;
    }
    const timer = setInterval(() => {
      stepSimulation(0.1);
    }, 100);
    return () => clearInterval(timer);
  }, [dataSourceMode, runState, stepSimulation]);

  return (
    <div className="flex flex-1 overflow-hidden bg-[#F4F7FB]">
      <aside className="flex w-64 shrink-0 flex-col justify-between border-r border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
        <div>
          <p className="mb-2.5 px-3 font-mono text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
            Warehouse Operations
          </p>
          <nav className="space-y-1">
            {ADMIN_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                      isActive
                        ? 'bg-blue-50 text-[#2563EB] ring-1 ring-blue-200'
                        : 'text-[#64748B] hover:bg-[#F4F7FB] hover:text-[#172B4D]'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.to === '/admin/alerts' && unresolvedCount > 0 && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 font-mono text-[10px] font-bold text-[#DC2626]">
                      {unresolvedCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#172B4D]">
            <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
            <span>{userSession.username}</span>
          </div>
          <p className="mt-1 font-mono text-[10px] text-[#64748B]">
            ROLE: <span className="font-bold text-[#2563EB]">{userSession.role}</span> · {userSession.authProvider}
          </p>
        </div>
      </aside>

      <section className="flex-1 overflow-y-auto p-6">
        <Outlet />
      </section>
    </div>
  );
};
