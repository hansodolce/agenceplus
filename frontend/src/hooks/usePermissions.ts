import { useAuthStore } from '@/stores/authStore';
import { hasPermission, hasAnyPermission, type Permission } from '@/lib/permissions';

export function usePermissions() {
  const role = useAuthStore(state => state.user?.role);

  return {
    can: (permission: Permission) => hasPermission(role, permission),
    canAny: (permissions: Permission[]) => hasAnyPermission(role, permissions),
    role,
    isSuperAdmin: role === 'SUPER_ADMIN',
    isAgencyAdmin: role === 'AGENCY_ADMIN',
    isManager: role === 'AGENCY_MANAGER',
    isAgent: role === 'AGENCY_AGENT',
  };
}
