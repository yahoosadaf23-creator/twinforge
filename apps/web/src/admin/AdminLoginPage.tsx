import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { MOCK_USERS } from './rbac';
import { AuthPortalCard } from '../components/AuthPortalCard';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const adminCredentials = MOCK_USERS.filter((u) => u.role === 'ADMIN');

  return (
    <div className="flex flex-1 items-center justify-center overflow-y-auto bg-[#F4F7FB] p-6">
      <AuthPortalCard
        badgeLabel="Restricted Administrator Portal"
        badgeClassName="border-amber-200 bg-amber-50 text-[#D97706]"
        title="Administrator Sign In"
        subtitle="Authorized Admin access only: system settings, fault injection, RBAC, analytics, and Amazon Cognito readiness."
        icon={<ShieldCheck className="h-5 w-5 text-[#F59E0B]" />}
        allowedCredentials={adminCredentials}
        defaultUsername="admin"
        defaultPassword="admin123"
        mismatchMessage="Administrator credentials required. Factory Operators and Viewers should sign in via the User Portal (/login)."
        alternateLinkTo="/login"
        alternateLinkLabel="User / Operator Login"
        onSuccessRedirect={() => navigate('/admin/dashboard')}
      />
    </div>
  );
};
