import type { UserSession } from '@twinforge/shared-types';

export type UserRole = UserSession['role'];

export interface MockUserCredential {
  username: string;
  password: string;
  role: UserRole;
  description: string;
}

export const MOCK_USERS: MockUserCredential[] = [
  {
    username: 'admin',
    password: 'admin123',
    role: 'ADMIN',
    description: 'Full factory control, fault simulation, alerts, and system settings.',
  },
  {
    username: 'operator',
    password: 'op123',
    role: 'OPERATOR',
    description: 'Can operate machines, dispatch truck, and resolve alerts.',
  },
  {
    username: 'viewer',
    password: 'view123',
    role: 'VIEWER',
    description: 'Read-only monitoring across dashboard, inventory, and analytics.',
  },
];

export function getRolePermissions(role: UserRole) {
  return {
    canControlMachines: role === 'ADMIN' || role === 'OPERATOR',
    canControlTruck: role === 'ADMIN' || role === 'OPERATOR',
    canResolveAlerts: role === 'ADMIN' || role === 'OPERATOR',
    canInjectFaults: role === 'ADMIN',
    canEditSettings: role === 'ADMIN',
  };
}
