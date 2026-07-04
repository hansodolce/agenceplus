import { Role } from '@/types';

export type Permission =
  | 'view:dashboard'
  | 'view:buildings' | 'create:buildings' | 'edit:buildings' | 'delete:buildings'
  | 'view:properties' | 'create:properties' | 'edit:properties' | 'delete:properties'
  | 'view:owners' | 'create:owners' | 'edit:owners' | 'delete:owners'
  | 'view:tenants' | 'create:tenants' | 'edit:tenants' | 'delete:tenants'
  | 'view:contracts' | 'create:contracts' | 'edit:contracts' | 'delete:contracts'
  | 'view:payments' | 'create:payments' | 'edit:payments' | 'delete:payments'
  | 'view:rents'
  | 'view:commissions'
  | 'view:settlements' | 'create:settlements' | 'edit:settlements'
  | 'view:deposits' | 'edit:deposits'
  | 'view:maintenance' | 'create:maintenance' | 'edit:maintenance'
  | 'view:providers' | 'create:providers' | 'edit:providers' | 'delete:providers'
  | 'view:inspections' | 'create:inspections' | 'edit:inspections' | 'delete:inspections'
  | 'view:documents' | 'create:documents' | 'delete:documents'
  | 'view:reports' | 'export:reports'
  | 'view:settings' | 'edit:settings'
  | 'view:agencies' | 'manage:agencies'
  | 'view:activity'
  | 'view:charges' | 'edit:charges'
  | 'view:notifications';

const rolePermissions: Record<Role, Permission[]> = {
  SUPER_ADMIN: [
    'view:dashboard',
    'view:buildings', 'create:buildings', 'edit:buildings', 'delete:buildings',
    'view:properties', 'create:properties', 'edit:properties', 'delete:properties',
    'view:owners', 'create:owners', 'edit:owners', 'delete:owners',
    'view:tenants', 'create:tenants', 'edit:tenants', 'delete:tenants',
    'view:contracts', 'create:contracts', 'edit:contracts', 'delete:contracts',
    'view:payments', 'create:payments', 'edit:payments', 'delete:payments',
    'view:rents',
    'view:commissions',
    'view:settlements', 'create:settlements', 'edit:settlements',
    'view:deposits', 'edit:deposits',
    'view:maintenance', 'create:maintenance', 'edit:maintenance',
    'view:providers', 'create:providers', 'edit:providers', 'delete:providers',
    'view:inspections', 'create:inspections', 'edit:inspections', 'delete:inspections',
    'view:documents', 'create:documents', 'delete:documents',
    'view:reports', 'export:reports',
    'view:settings', 'edit:settings',
    'view:agencies', 'manage:agencies',
    'view:activity',
    'view:charges', 'edit:charges',
    'view:notifications',
  ],
  AGENCY_ADMIN: [
    'view:dashboard',
    'view:buildings', 'create:buildings', 'edit:buildings', 'delete:buildings',
    'view:properties', 'create:properties', 'edit:properties', 'delete:properties',
    'view:owners', 'create:owners', 'edit:owners', 'delete:owners',
    'view:tenants', 'create:tenants', 'edit:tenants', 'delete:tenants',
    'view:contracts', 'create:contracts', 'edit:contracts', 'delete:contracts',
    'view:payments', 'create:payments', 'edit:payments', 'delete:payments',
    'view:rents',
    'view:commissions',
    'view:settlements', 'create:settlements', 'edit:settlements',
    'view:deposits', 'edit:deposits',
    'view:maintenance', 'create:maintenance', 'edit:maintenance',
    'view:providers', 'create:providers', 'edit:providers', 'delete:providers',
    'view:inspections', 'create:inspections', 'edit:inspections', 'delete:inspections',
    'view:documents', 'create:documents', 'delete:documents',
    'view:reports', 'export:reports',
    'view:settings', 'edit:settings',
    'view:activity',
    'view:charges', 'edit:charges',
    'view:notifications',
  ],
  AGENCY_MANAGER: [
    'view:dashboard',
    'view:buildings', 'create:buildings', 'edit:buildings',
    'view:properties', 'create:properties', 'edit:properties',
    'view:owners', 'create:owners', 'edit:owners',
    'view:tenants', 'create:tenants', 'edit:tenants',
    'view:contracts', 'create:contracts', 'edit:contracts',
    'view:payments', 'create:payments',
    'view:rents',
    'view:commissions',
    'view:settlements', 'create:settlements',
    'view:deposits',
    'view:maintenance', 'create:maintenance', 'edit:maintenance',
    'view:providers', 'create:providers', 'edit:providers',
    'view:inspections', 'create:inspections', 'edit:inspections',
    'view:documents', 'create:documents',
    'view:reports',
    'view:charges',
    'view:notifications',
  ],
  AGENCY_AGENT: [
    'view:dashboard',
    'view:buildings',
    'view:properties',
    'view:owners',
    'view:tenants',
    'view:contracts',
    'view:payments',
    'view:rents',
    'view:commissions',
    'view:deposits',
    'view:maintenance', 'create:maintenance',
    'view:providers',
    'view:inspections', 'create:inspections',
    'view:documents', 'create:documents',
    'view:reports',
    'view:notifications',
  ],
};

export function hasPermission(role: Role | undefined, permission: Permission): boolean {
  if (!role) return false;
  return rolePermissions[role]?.includes(permission) ?? false;
}

export function hasAnyPermission(role: Role | undefined, permissions: Permission[]): boolean {
  return permissions.some(p => hasPermission(role, p));
}

export function can(permission: Permission): boolean {
  return false;
}

export interface NavItem {
  label: string;
  href: string;
  icon: string;
  permission?: Permission;
}

export function getNavigationByRole(role: Role | undefined): NavItem[] {
  const allItems: NavItem[] = [
    { label: 'Tableau de bord', href: '/dashboard', icon: 'LayoutDashboard', permission: 'view:dashboard' },
    { label: 'Immeubles', href: '/buildings', icon: 'Building2', permission: 'view:buildings' },
    { label: 'Biens', href: '/properties', icon: 'Home', permission: 'view:properties' },
    { label: 'Propriétaires', href: '/owners', icon: 'Users', permission: 'view:owners' },
    { label: 'Locataires', href: '/tenants', icon: 'UserPlus', permission: 'view:tenants' },
    { label: 'Contrats', href: '/contracts', icon: 'FileText', permission: 'view:contracts' },
    { label: 'Loyers', href: '/rents', icon: 'CalendarDays', permission: 'view:rents' },
    { label: 'Paiements', href: '/payments', icon: 'CreditCard', permission: 'view:payments' },
    { label: 'Commissions', href: '/commissions', icon: 'Percent', permission: 'view:commissions' },
    { label: 'Reversements', href: '/settlements', icon: 'ArrowLeftRight', permission: 'view:settlements' },
    { label: 'Cautions', href: '/deposits', icon: 'ShieldCheck', permission: 'view:deposits' },
    { label: 'Maintenance', href: '/maintenance', icon: 'Wrench', permission: 'view:maintenance' },
    { label: 'Prestataires', href: '/providers', icon: 'HardHat', permission: 'view:providers' },
    { label: 'États des lieux', href: '/inspections', icon: 'ClipboardCheck', permission: 'view:inspections' },
    { label: 'Documents', href: '/documents', icon: 'FolderOpen', permission: 'view:documents' },
    { label: 'Rapports', href: '/reports', icon: 'BarChart3', permission: 'view:reports' },
    { label: 'Charges', href: '/charges', icon: 'Receipt', permission: 'view:charges' },
    { label: 'Notifications', href: '/notifications', icon: 'Bell', permission: 'view:notifications' },
    { label: 'Paramètres', href: '/settings', icon: 'Settings', permission: 'view:settings' },
    { label: 'Activité', href: '/activity', icon: 'Activity', permission: 'view:activity' },
    { label: 'Agences', href: '/agencies', icon: 'Building2', permission: 'view:agencies' },
  ];

  if (!role) return [];
  return allItems.filter(item => !item.permission || hasPermission(role, item.permission));
}
