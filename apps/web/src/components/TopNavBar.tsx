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
  Radio,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { useFactoryStore } from '../store/useFactoryStore';

export const TopNavBar: React.FC = () => {
  const runState = useFactoryStore((s) => s.runState);
  const simTimeSec = useFactoryStore((s) => s.simTimeSec);
  const dataSourceMode = useFactoryStore((s) => s.dataSourceMode);
  const backendStatus = useFactoryStore((s) => s.backendStatus);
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

  const connectionBadge = (() => {
    if (dataSourceMode === 'AWS_CONNECTED') {
      return {
        label: 'AWS CONNECTED',
        style: 'border-emerald-200 bg-emerald-50 text-emerald-700',
        icon: <Cloud className="h-3.5 w-3.5 text-emerald-600" />,
        title: 'Connected to AWS IoT TwinMaker & IoT Core',
      };
    }
    if (dataSourceMode === 'SIMULATOR_BACKEND') {
      const style =
        backendStatus === 'CONNECTED'
          ? 'border-blue-200 bg-blue-50 text-[#2563EB]'
          : backendStatus === 'ERROR'
          ? 'border-red-200 bg-red-50 text-red-600'
          : 'border-amber-200 bg-amber-50 text-amber-700';
      return {
        label: `BACKEND SIMULATOR (${backendStatus})`,
        style,
        icon: <Radio className="h-3.5 w-3.5" />,
        title: `Node.js MQTT Backend Simulator (${backendStatus})`,
      };
    }
    return {
      label: 'LOCAL SIMULATION',
      style: 'border-amber-200 bg-amber-50 text-amber-800',
      icon: <WifiOff className="h-3.5 w-3.5 text-[#F59E0B]" />,
      title: 'Running local software simulation. Not connected to AWS.',
    };
  })();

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
            <p className="text-[11px] font-medium text-[#64748B]">Smart Factory Digital Twin</p>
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

      {/* Right Status Telemetry */}
      <div className="flex items-center gap-2.5">
        <div
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold ${statusBadgeStyle}`}
        >
          <Activity className="h-3 w-3" />
          <span>{runState}</span>
          <span className="opacity-40">|</span>
          <span>{formatTime(simTimeSec)}</span>
        </div>

        <div
          title={connectionBadge.title}
          className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold sm:flex ${connectionBadge.style}`}
        >
          {connectionBadge.icon}
          <span>{connectionBadge.label}</span>
        </div>

        <div className="hidden items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-2.5 py-1 text-xs font-semibold text-[#172B4D] md:flex">
          <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
          <span className="font-mono text-[11px]">
            {userSession.authenticated ? userSession.role : 'GUEST'}
          </span>
        </div>

        <NavLink
          to="/login"
          className="hidden rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#64748B] transition hover:bg-[#F4F7FB] hover:text-[#172B4D] lg:inline-flex"
        >
          User Login
        </NavLink>
        <NavLink
          to="/admin/login"
          className="hidden rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] transition hover:bg-blue-50 lg:inline-flex"
        >
          Admin Login
        </NavLink>
        {userSession.authenticated && (
          <button
            type="button"
            onClick={logoutUser}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#64748B] transition hover:bg-red-50 hover:text-[#DC2626]"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </header>
  );
};
