import React from 'react';
import { useNavigate } from 'react-router-dom';
import { HardHat } from 'lucide-react';
import { AuthPortalCard } from '../components/AuthPortalCard';

export const UserLoginPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <main className="flex flex-1 items-center justify-center overflow-y-auto bg-[#F4F7FB] p-6">
      <AuthPortalCard
        badgeLabel="Factory Floor User Portal"
        badgeClassName="border-blue-200 bg-blue-50 text-[#2563EB]"
        title="Operator & Viewer Sign In"
        subtitle="Sign in with your Amazon Cognito account to access the AWS-connected 3D Smart Factory."
        icon={<HardHat className="h-5 w-5 text-[#2563EB]" />}
        allowedRoles={['OPERATOR', 'VIEWER', 'ADMIN']}
        roleSummaryText="Roles are mapped directly from Cognito JWT `cognito:groups` claims (`OPERATOR`, `VIEWER`, `ADMIN`)."
        mismatchMessage="Your Cognito user group is not authorized for the Factory Floor portal."
        alternateLinkTo="/admin/login"
        alternateLinkLabel="Admin Portal"
        onSuccessRedirect={() => navigate('/factory')}
      />
    </main>
  );
};
