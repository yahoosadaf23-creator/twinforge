import React from 'react';
import { useNavigate } from 'react-router-dom';
import { HardHat } from 'lucide-react';
import { MOCK_USERS } from '../admin/rbac';
import { AuthPortalCard } from '../components/AuthPortalCard';

export const UserLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const userCredentials = MOCK_USERS.filter((u) => u.role === 'OPERATOR' || u.role === 'VIEWER');

  return (
    <main className="flex flex-1 items-center justify-center overflow-y-auto bg-[#F4F7FB] p-6">
      <AuthPortalCard
        badgeLabel="Factory Floor User Portal"
        badgeClassName="border-blue-200 bg-blue-50 text-[#2563EB]"
        title="Operator & Viewer Sign In"
        subtitle="Sign in to access the 3D Smart Factory workspace. Operators can control machinery; Viewers have read-only monitoring."
        icon={<HardHat className="h-5 w-5 text-[#2563EB]" />}
        allowedCredentials={userCredentials}
        defaultUsername="operator"
        defaultPassword="op123"
        mismatchMessage="Invalid user credentials. Use an Operator or Viewer account (Admins sign in via /admin/login)."
        alternateLinkTo="/admin/login"
        alternateLinkLabel="Admin Portal"
        onSuccessRedirect={() => navigate('/factory')}
      />
    </main>
  );
};
