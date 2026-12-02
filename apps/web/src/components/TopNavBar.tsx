import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  Boxes,
  Cpu,
  LayoutDashboard,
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

  const formatTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = Math.floor(sec % 60);
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const statusBadgeStyle =
    runState === 'RUNNING'
      ? 'border-telemetry-green/40 bg-telemetry-green/15 text-telemetry-green'
      : runState === 'PAUSED'
      ? 'border-telemetry-yellow/40 bg-telemetry-yellow/15 text-telemetry-yellow'
      : 'border-slate-600 bg-navy-800 text-slate-300';

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-navy-700/80 bg-navy-900/95 px-4 backdrop-blur">
      <div className="flex items-center gap-6">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-aws-orange/20 ring-1 ring-aws-orange/50">
            <Cpu className="h-4 w-4 text-aws-orange" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-wider text-white">TWINFORGE</span>
              <span className="rounded bg-aws-orange/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-aws-orange">
                PHASE 4
              </span>
            </div>
            <p className="text-[11px] text-slate-400">3D Smart Factory & Digital Twin</p>
          </div>
        </div>

        {/* Main Navigation */}
        <nav className="flex items-center gap-1.5">
          <NavLink
            to="/factory"
            className={({ isActive }) =>
              `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                isActive
                  ? 'bg-telemetry-cyan/15 text-telemetry-cyan ring-1 ring-telemetry-cyan/40'
                  : 'text-slate-300 hover:bg-navy-800 hover:text-white'
              }`
            }
          >
            <Boxes className="h-3.5 w-3.5" />
            3D Factory
          </NavLink>
          <NavLink
            to="/admin/dashboard"
            className={({ isActive }) =>
              `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                isActive
                  ? 'bg-aws-orange/15 text-aws-orange ring-1 ring-aws-orange/40'
                  : 'text-slate-300 hover:bg-navy-800 hover:text-white'
              }`
            }
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            Admin Panel
          </NavLink>
        </nav>
      </div>

      {/* Right Status Telemetry */}
      <div className="flex items-center gap-3">
        <div className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold ${statusBadgeStyle}`}>
          <Activity className="h-3 w-3" />
          <span>{runState}</span>
          <span className="text-slate-400">|</span>
          <span>{formatTime(simTimeSec)}</span>
        </div>

        <div
          title={
            dataSourceMode === 'SIMULATOR_BACKEND'
              ? `Connected to Node.js Simulator Backend (${backendStatus})`
              : 'Running local in-browser simulation. Connect backend in Admin Settings.'
          }
          className="hidden items-center gap-1.5 rounded-full border border-slate-700 bg-navy-800 px-2.5 py-1 font-mono text-[11px] text-slate-300 sm:flex"
        >
          {dataSourceMode === 'SIMULATOR_BACKEND' ? (
            <Radio
              className={`h-3 w-3 ${
                backendStatus === 'CONNECTED'
                  ? 'text-telemetry-green'
                  : backendStatus === 'ERROR'
                  ? 'text-telemetry-red'
                  : 'text-telemetry-yellow'
              }`}
            />
          ) : (
            <WifiOff className="h-3 w-3 text-telemetry-yellow" />
          )}
          <span>
            {dataSourceMode === 'LOCAL_MOCK'
              ? 'LOCAL SIMULATION'
              : dataSourceMode === 'SIMULATOR_BACKEND'
              ? `SIMULATOR MQTT (${backendStatus})`
              : 'AWS TWINMAKER'}
          </span>
        </div>

        <div className="hidden items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-800/80 px-2.5 py-1 text-xs text-slate-300 md:flex">
          <ShieldCheck className="h-3.5 w-3.5 text-telemetry-cyan" />
          <span className="font-mono text-[11px]">{userSession.role}</span>
        </div>
      </div>
    </header>
  );
};
