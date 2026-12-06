import type { UserSession } from '@twinforge/shared-types';

export type UserRole = UserSession['role'];

export function getRolePermissions(role: UserRole) {
  return {
    canControlMachines: role === 'ADMIN' || role === 'OPERATOR',
    canControlTruck: role === 'ADMIN' || role === 'OPERATOR',
    canResolveAlerts: role === 'ADMIN' || role === 'OPERATOR',
    canInjectFaults: role === 'ADMIN',
    canEditSettings: role === 'ADMIN',
  };
}

/**
 * Resolves the highest-privilege TwinForge role from Amazon Cognito `cognito:groups` JWT claims.
 * Defaults to least-privilege `VIEWER` if no higher group is assigned.
 */
export function resolveRoleFromCognitoGroups(groups: string[] | undefined): UserRole {
  if (!groups || groups.length === 0) {
    return 'VIEWER';
  }
  const normalized = groups.map((g) => g.toUpperCase());
  if (normalized.includes('ADMIN')) return 'ADMIN';
  if (normalized.includes('OPERATOR')) return 'OPERATOR';
  return 'VIEWER';
}
