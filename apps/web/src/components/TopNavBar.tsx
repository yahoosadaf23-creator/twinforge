import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Boxes,
  Cloud,
  Cpu,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { useFactoryStore } from '../store/useFactoryStore';

export const TopNavBar: React.FC = () => {
  const runState = useFactoryStore((s) => s.runState);
  const simTimeSec = useFactoryStore((s) => s.simTimeSec);
  const dataSourceMode = useFactoryStore((s) => s.dataSourceMode);
  const awsStatus = useFactoryStore((s) => s.awsStatus);
  const userSession = useFactoryStore((s) => s.userSession);
  const logoutUser = useFactoryStore((s) => s.logoutUser);

  const formatTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = Math.floor(sec % 60);
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const statusBadgeStyle =
    runState === 'RUNNING'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : runState === 'PAUSED'
      ? 'border-amber-200 bg-amber-50 text-amber-700'
      : 'border-[#E2E8F0] bg-[#F4F7FB] text-[#64748B]';

  const connectionBadge =
    dataSourceMode === 'AWS_CONNECTED'
      ? {
          label: 'AWS CONNECTED',
          style: 'border-emerald-200 bg-emerald-50 text-emerald-700',
          icon: <Cloud className="h-3.5 w-3.5 text-emerald-600" />,
          title: 'Connected to AWS API Gateway, IoT Core, Step Functions, SiteWise & TwinMaker',
        }
      : dataSourceMode === 'LOCAL_MOCK'
      ? {
          label: 'LOCAL SIMULATION',
          style: 'border-blue-200 bg-blue-50 text-[#2563EB]',
          icon: <Cpu className="h-3.5 w-3.5 text-[#2563EB]" />,
          title: 'Running offline in Local Simulation Engine (not connected to AWS Cloud)',
        }
      : {
          label: `AWS DISCONNECTED (${awsStatus})`,
          style:
            awsStatus === 'ERROR'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-amber-200 bg-amber-50 text-amber-800',
          icon: <WifiOff className="h-3.5 w-3.5 text-[#D97706]" />,
          title: 'Not connected to AWS Cloud. Switch to Local Simulation or connect AWS Cloud.',
        };

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-[#FFFFFF] px-5 shadow-sm">
      <div className="flex items-center gap-7">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-sm">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <span className="text-sm font-bold tracking-wider text-[#172B4D]">TWINFORGE</span>
            <p className="text-[11px] font-medium text-[#64748B]">AWS Smart Factory Digital Twin</p>
          </div>
        </div>

        {/* Main Navigation */}
        <nav className="flex items-center gap-1">
          <NavLink
            to="/factory"
            className={({ isActive }) =>
              `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? 'bg-blue-50 text-[#2563EB] ring-1 ring-blue-200'
                  : 'text-[#64748B] hover:bg-[#F4F7FB] hover:text-[#172B4D]'
              }`
            }
          >
            <Boxes className="h-3.5 w-3.5" />
            3D Factory
          </NavLink>
          <NavLink
            to="/admin/dashboard"
            className={({ isActive }) =>
              `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? 'bg-blue-50 text-[#2563EB] ring-1 ring-blue-200'
                  : 'text-[#64748B] hover:bg-[#F4F7FB] hover:text-[#172B4D]'
              }`
            }
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            Admin Panel
          </NavLink>
          <NavLink
            to="/admin/analytics"
            className={({ isActive }) =>
              `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? 'bg-blue-50 text-[#2563EB] ring-1 ring-blue-200'
                  : 'text-[#64748B] hover:bg-[#F4F7FB] hover:text-[#172B4D]'
              }`
            }
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Analytics
          </NavLink>
        </nav>
      </div>

      {/* Right Status Indicators */}
      <div className="flex items-center gap-2.5">
        <div className="hidden items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-3 py-1 font-mono text-xs sm:flex">
          <Activity className="h-3.5 w-3.5 text-[#2563EB]" />
          <span className="text-[#64748B]">SIM</span>
          <span className="font-semibold text-[#172B4D]">{formatTime(simTimeSec)}</span>
        </div>

        <span
          className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold ${statusBadgeStyle}`}
        >
          {runState}
        </span>

        <div
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${connectionBadge.style}`}
          title={connectionBadge.title}
        >
          {connectionBadge.icon}
          <span className="hidden md:inline">{connectionBadge.label}</span>
        </div>

        <NavLink
          to={userSession.role === 'ADMIN' ? '/admin/login' : '/login'}
          className="hidden items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-2.5 py-1 text-[11px] font-semibold text-[#172B4D] hover:bg-slate-200/70 lg:flex"
          title="Switch Cognito account"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
          <span>{userSession.authenticated ? userSession.role : 'SIGNED OUT'}</span>
        </NavLink>

        {userSession.authenticated && (
          <button
            type="button"
            onClick={logoutUser}
            title="Sign Out"
            className="hidden items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2 py-1 text-[11px] font-semibold text-[#64748B] hover:text-[#DC2626] lg:flex"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </header>
  );
};
