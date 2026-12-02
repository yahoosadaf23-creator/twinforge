import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import type { UserRole } from '../admin/rbac';
import { useFactoryStore } from '../store/useFactoryStore';

interface RoleGuardProps {
  allowedRoles: UserRole[];
  redirectTo: string;
  children: React.ReactNode;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({
  allowedRoles,
  redirectTo,
  children,
}) => {
  const userSession = useFactoryStore((s) => s.userSession);

  if (!userSession.authenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  if (!allowedRoles.includes(userSession.role)) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#F4F7FB] p-6">
        <div className="max-w-md rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 text-center shadow-sm">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-[#F59E0B]">
            <Lock className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-base font-bold text-[#172B4D]">Restricted Access</h2>
          <p className="mt-1.5 text-xs text-[#64748B]">
            You are currently signed in as <strong className="text-[#172B4D]">{userSession.role}</strong>. This section requires{' '}
            <strong className="text-[#2563EB]">{allowedRoles.join(' or ')}</strong> permissions.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Link
              to="/factory"
              className="rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] px-3.5 py-2 text-xs font-semibold text-[#172B4D] hover:bg-slate-200/70"
            >
              Back to 3D Factory
            </Link>
            <Link
              to={redirectTo}
              className="rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Switch Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
