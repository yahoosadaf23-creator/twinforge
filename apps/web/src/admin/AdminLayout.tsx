import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Cpu,
  LayoutDashboard,
  LogIn,
  Package,
  Settings,
  Truck,
} from 'lucide-react';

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
  return (
    <div className="flex flex-1 overflow-hidden bg-navy-950">
      <aside className="w-56 shrink-0 border-r border-navy-800 bg-navy-900/90 p-3">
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
                  `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                    isActive
                      ? 'bg-aws-orange/15 text-aws-orange ring-1 ring-aws-orange/40'
                      : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
      </aside>

      <section className="flex-1 overflow-y-auto p-6">
        <Outlet />
      </section>
    </div>
  );
};
