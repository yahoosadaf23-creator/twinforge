import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, LogIn } from 'lucide-react';
import type { MockUserCredential, UserRole } from '../admin/rbac';
import { useFactoryStore } from '../store/useFactoryStore';

interface AuthPortalCardProps {
  badgeLabel: string;
  badgeClassName: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  allowedCredentials: MockUserCredential[];
  defaultUsername: string;
  defaultPassword: string;
  mismatchMessage: string;
  alternateLinkTo: string;
  alternateLinkLabel: string;
  onSuccessRedirect: (role: UserRole) => void;
}

export const AuthPortalCard: React.FC<AuthPortalCardProps> = ({
  badgeLabel,
  badgeClassName,
  title,
  subtitle,
  icon,
  allowedCredentials,
  defaultUsername,
  defaultPassword,
  mismatchMessage,
  alternateLinkTo,
  alternateLinkLabel,
  onSuccessRedirect,
}) => {
  const userSession = useFactoryStore((s) => s.userSession);
  const loginUser = useFactoryStore((s) => s.loginUser);
  const logoutUser = useFactoryStore((s) => s.logoutUser);

  const [username, setUsername] = useState(defaultUsername);
  const [password, setPassword] = useState(defaultPassword);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const match = allowedCredentials.find(
      (u) => u.username === username.trim() && u.password === password
    );
    if (!match) {
      setError(mismatchMessage);
      return;
    }
    setError('');
    loginUser(match.username, match.role);
    onSuccessRedirect(match.role);
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${badgeClassName}`}
          >
            {badgeLabel}
          </span>
          <h1 className="mt-2 flex items-center gap-2 text-xl font-bold text-[#172B4D]">
            {icon}
            {title}
          </h1>
          <p className="mt-1 text-xs text-[#64748B]">{subtitle}</p>
        </div>

        <Link
          to={alternateLinkTo}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#2563EB] shadow-sm transition hover:bg-blue-50"
        >
          {alternateLinkLabel}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-sm"
        >
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#172B4D]">
            <LogIn className="h-4 w-4 text-[#2563EB]" />
            Account Sign In
          </h2>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#64748B]">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] px-3 py-2 text-xs text-[#172B4D] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#64748B]">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] px-3 py-2 text-xs text-[#172B4D] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]">
              {error}
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-[#2563EB] py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Sign In
            </button>
            {userSession.authenticated && (
              <button
                type="button"
                onClick={logoutUser}
                className="rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] px-3.5 py-2.5 text-xs font-semibold text-[#64748B] hover:text-[#172B4D]"
              >
                Sign Out
              </button>
            )}
          </div>
        </form>

        <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#172B4D]">Demo Portal Credentials</h2>
            <span className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
              {userSession.authenticated ? `${userSession.username} (${userSession.role})` : 'SIGNED OUT'}
            </span>
          </div>

          <div className="space-y-2.5">
            {allowedCredentials.map((u) => (
              <div
                key={u.username}
                className={`rounded-xl border p-3.5 ${
                  userSession.authenticated && userSession.role === u.role
                    ? 'border-blue-300 bg-blue-50/70'
                    : 'border-[#E2E8F0] bg-[#F4F7FB]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-bold text-[#172B4D]">
                      {u.username} / {u.password}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">{u.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUsername(u.username);
                      setPassword(u.password);
                      setError('');
                      loginUser(u.username, u.role);
                      onSuccessRedirect(u.role);
                    }}
                    className="shrink-0 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#2563EB] shadow-sm hover:bg-blue-50"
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
