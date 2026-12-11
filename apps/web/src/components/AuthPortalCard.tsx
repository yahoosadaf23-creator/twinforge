import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Cloud, ExternalLink, LogIn, ShieldAlert } from 'lucide-react';
import type { UserRole } from '../admin/rbac';
import {
  getCognitoConfig,
  getCognitoConfigError,
  getCognitoHostedUiLoginUrl,
} from '../services/cognitoAuth';
import { useFactoryStore } from '../store/useFactoryStore';

interface AuthPortalCardProps {
  badgeLabel: string;
  badgeClassName: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  allowedRoles: UserRole[];
  roleSummaryText: string;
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
  allowedRoles,
  roleSummaryText,
  mismatchMessage,
  alternateLinkTo,
  alternateLinkLabel,
  onSuccessRedirect,
}) => {
  const userSession = useFactoryStore((s) => s.userSession);
  const signInCognito = useFactoryStore((s) => s.signInCognito);
  const logoutUser = useFactoryStore((s) => s.logoutUser);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const cognitoConfig = getCognitoConfig();
  const cognitoConfigError = getCognitoConfigError();
  const hostedUiUrl =
    typeof window !== 'undefined'
      ? getCognitoHostedUiLoginUrl(`${window.location.origin}/login`)
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (cognitoConfigError) {
      setError(cognitoConfigError);
      return;
    }

    if (!username.trim() || !password) {
      setError('Enter your Amazon Cognito username/email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await signInCognito(username, password);
      if (!allowedRoles.includes(session.role)) {
        logoutUser();
        setError(mismatchMessage);
        return;
      }
      onSuccessRedirect(session.role);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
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
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-sm"
        >
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#172B4D]">
            <LogIn className="h-4 w-4 text-[#2563EB]" />
            Amazon Cognito Sign In
          </h2>

          <div>
            <label
              htmlFor="cognito-username"
              className="mb-1 block text-xs font-medium text-[#64748B]"
            >
              Cognito Username / Email
            </label>
            <input
              id="cognito-username"
              name="username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="operator@factory.example"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] px-3 py-2 text-xs text-[#172B4D] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="cognito-password"
              className="mb-1 block text-xs font-medium text-[#64748B]"
            >
              Password
            </label>
            <input
              id="cognito-password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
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
              disabled={submitting || !cognitoConfig}
              className="flex-1 rounded-xl bg-[#2563EB] py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Authenticating with Cognito...' : 'Sign In with AWS Cognito'}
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

          {hostedUiUrl && (
            <a
              href={hostedUiUrl}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] py-2 text-xs font-semibold text-[#2563EB] hover:bg-blue-50"
            >
              Continue with Cognito Hosted UI
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </form>

        <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#172B4D]">
              <Cloud className="h-4 w-4 text-[#2563EB]" />
              AWS Authentication Status
            </h2>
            <span className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
              {userSession.authenticated
                ? `${userSession.username} (${userSession.role})`
                : 'SIGNED OUT'}
            </span>
          </div>

          <p className="text-xs text-[#64748B]">{roleSummaryText}</p>

          {cognitoConfig ? (
            <div className="space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 font-mono text-[11px] text-emerald-800">
              <p className="font-bold">Cognito User Pool Configured</p>
              <p>Region: {cognitoConfig.region}</p>
              <p>User Pool: {cognitoConfig.userPoolId}</p>
              <p>Allowed Groups: {allowedRoles.join(', ')}</p>
            </div>
          ) : (
            <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <p className="flex items-center gap-1.5 font-bold">
                <ShieldAlert className="h-4 w-4 text-[#D97706]" />
                Cognito Configuration Required
              </p>
              <p className="text-[11px]">
                {cognitoConfigError} Mock credentials and local bypass logins are permanently disabled.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
