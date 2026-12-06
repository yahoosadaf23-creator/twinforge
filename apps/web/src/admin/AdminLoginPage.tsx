import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { AuthPortalCard } from '../components/AuthPortalCard';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex flex-1 items-center justify-center overflow-y-auto bg-[#F4F7FB] p-6">
      <AuthPortalCard
        badgeLabel="Restricted Administrator Portal"
        badgeClassName="border-amber-200 bg-amber-50 text-[#D97706]"
        title="Administrator Sign In"
        subtitle="Authorized Cognito `ADMIN` group access only: AWS settings, fault injection, RBAC, and Step Functions monitoring."
        icon={<ShieldCheck className="h-5 w-5 text-[#F59E0B]" />}
        allowedRoles={['ADMIN']}
        roleSummaryText="Requires membership in the `ADMIN` Amazon Cognito User Pool group."
        mismatchMessage="Administrator Cognito group (`ADMIN`) required. Operators and Viewers sign in via /login."
        alternateLinkTo="/login"
        alternateLinkLabel="User / Operator Login"
        onSuccessRedirect={() => navigate('/admin/dashboard')}
      />
    </div>
  );
};
