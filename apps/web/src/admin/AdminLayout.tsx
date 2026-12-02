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
  const runState = useFactoryStore((s) => s.runState);
  const stepSimulation = useFactoryStore((s) => s.stepSimulation);

  const unresolvedCount = alerts.filter((a) => !a.resolved && a.severity !== 'INFO').length;

  // Keep simulation advancing in real time while the user monitors or operates /admin/* views
  useEffect(() => {
    if (runState !== 'RUNNING') return;
    const timer = window.setInterval(() => {
      stepSimulation(0.05);
    }, 50);
    return () => window.clearInterval(timer);
  }, [runState, stepSimulation]);

  return (
    <div className="flex flex-1 overflow-hidden bg-navy-950">
      <aside className="flex w-60 shrink-0 flex-col justify-between border-r border-navy-800 bg-navy-900/95 p-3">
        <div>
          <p className="mb-2 px-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Operations Console
          </p>
          <nav className="space-y-1">
            {ADMIN_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                      isActive
                        ? 'bg-aws-orange/15 text-aws-orange ring-1 ring-aws-orange/40'
                        : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.to === '/admin/alerts' && unresolvedCount > 0 && (
                    <span className="rounded-full bg-telemetry-red/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-telemetry-red">
                      {unresolvedCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="rounded-xl border border-navy-800 bg-navy-950/70 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-telemetry-cyan" />
            <span>{userSession.username}</span>
          </div>
          <p className="mt-1 font-mono text-[10px] text-slate-400">
            ROLE: <span className="text-aws-orange">{userSession.role}</span> · {userSession.authProvider}
          </p>
        </div>
      </aside>

      <section className="flex-1 overflow-y-auto p-6">
        <Outlet />
      </section>
    </div>
  );
};
