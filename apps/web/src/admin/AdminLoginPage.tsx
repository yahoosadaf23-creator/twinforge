import React, { useState } from 'react';
import { LogIn, ShieldCheck } from 'lucide-react';
import { useFactoryStore } from '../store/useFactoryStore';
import { MOCK_USERS } from './rbac';

export const AdminLoginPage: React.FC = () => {
  const userSession = useFactoryStore((s) => s.userSession);
  const loginUser = useFactoryStore((s) => s.loginUser);
  const logoutUser = useFactoryStore((s) => s.logoutUser);

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const match = MOCK_USERS.find(
      (u) => u.username === username.trim() && u.password === password
    );
    if (!match) {
      setError('Invalid credentials. Use one of the mock role presets below.');
      return;
    }
    setError('');
    loginUser(match.username, match.role);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="border-b border-navy-800 pb-4">
        <h1 className="flex items-center gap-2 text-xl font-bold text-white">
          <ShieldCheck className="h-5 w-5 text-telemetry-cyan" />
          Authentication & Role-Based Access
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Development mock RBAC authentication (Admin, Operator, Viewer). Amazon Cognito integration arrives in Phase 6.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Login Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-navy-800 bg-navy-900 p-5"
        >
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <LogIn className="h-4 w-4 text-aws-orange" />
            Sign In (Local Mock Auth)
          </h2>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-xs text-white focus:border-telemetry-cyan focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-xs text-white focus:border-telemetry-cyan focus:outline-none"
            />
          </div>

          {error && <p className="text-xs text-telemetry-red">{error}</p>}

          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-aws-orange py-2 text-xs font-semibold text-navy-950 hover:brightness-110"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={logoutUser}
              className="rounded-lg border border-navy-700 bg-navy-800 px-3 py-2 text-xs text-slate-300 hover:bg-navy-700"
            >
              Drop to Viewer
            </button>
          </div>
        </form>

        {/* Quick Demo Role Switcher */}
        <div className="space-y-3 rounded-xl border border-navy-800 bg-navy-900 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Active Session & Quick Switch</h2>
            <span className="rounded bg-telemetry-cyan/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-telemetry-cyan">
              {userSession.role}
            </span>
          </div>

          <div className="space-y-2">
            {MOCK_USERS.map((u) => (
              <div
                key={u.username}
                className={`rounded-lg border p-3 ${
                  userSession.role === u.role
                    ? 'border-aws-orange/60 bg-aws-orange/10'
                    : 'border-navy-800 bg-navy-950/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-mono text-xs font-bold text-white">
                      {u.username} / {u.password}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">{u.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUsername(u.username);
                      setPassword(u.password);
                      loginUser(u.username, u.role);
                    }}
                    className="shrink-0 rounded-lg bg-navy-800 px-2.5 py-1 text-[11px] font-semibold text-telemetry-cyan ring-1 ring-navy-700 hover:bg-navy-700"
                  >
                    Use {u.role}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
