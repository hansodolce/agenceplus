import { NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/uiStore';
import { rentsApi, settlementsApi, maintenanceApi } from '@/services/api';

import { X } from 'lucide-react';
import {
  LayoutDashboard,
  Building2,
  Home,
  Users,
  UserPlus,
  FileText,
  CreditCard,
  Percent,
  ArrowLeftRight,
  Wrench,
  HardHat,
  ClipboardCheck,
  FolderOpen,
  BarChart3,
  Activity,
  Receipt,
  CalendarDays,
  ShieldCheck,
  Bell,
  Settings,
} from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { getNavigationByRole } from '@/lib/permissions';
import { useNotificationStore } from '@/stores/notificationStore';
import { useAuthStore } from '@/stores/authStore';

const iconMap: Record<string, React.FC<{ className?: string }>> = {
  LayoutDashboard,
  Building2,
  Home,
  Users,
  UserPlus,
  FileText,
  CreditCard,
  Percent,
  ArrowLeftRight,
  Wrench,
  HardHat,
  ClipboardCheck,
  FolderOpen,
  BarChart3,
  Activity,
  Receipt,
  CalendarDays,
  ShieldCheck,
  Bell,
  Settings,
};

interface SidebarProps {
  onClose?: () => void;
}

export function Sidebar({ onClose }: SidebarProps) {
  const sidebarOpen = useUIStore((state) => state.sidebarOpen);
  const { can, role } = usePermissions();
  const navItems = getNavigationByRole(role);

  const bottomItems = navItems.filter(
    (item) => item.href === '/app/notifications' || item.href === '/app/settings' || item.href === '/app/activity' || item.href === '/app/agencies'
  );
  const mainItems = navItems.filter(
    (item) => item.href !== '/app/notifications' && item.href !== '/app/settings' && item.href !== '/app/activity' && item.href !== '/app/agencies'
  );

  const unreadCount = useNotificationStore((state) => state.unreadCount);
  const selectedAgencyId = useAuthStore((state) => state.selectedAgencyId);

  const { data: overdueRents } = useQuery({
    queryKey: ['sidebar-overdue-rents', selectedAgencyId],
    queryFn: () => rentsApi.list({ status: 'OVERDUE', limit: '1' }),
    select: (res) => {
      const body = res.data as any;
      return body?.meta?.total ?? 0;
    },
    staleTime: 30000,
  });

  const { data: maintenanceCount } = useQuery({
    queryKey: ['sidebar-maintenance-open', selectedAgencyId],
    queryFn: () => maintenanceApi.getStats(),
    select: (res) => {
      const body = res.data as any;
      const byStatus: { status: string; count: number }[] = body?.data?.byStatus ?? [];
      return byStatus.find((s) => s.status === 'OPEN')?.count ?? 0;
    },
    staleTime: 30000,
  });

  const { data: pendingSettlements } = useQuery({
    queryKey: ['sidebar-pending-settlements', selectedAgencyId],
    queryFn: () => settlementsApi.getStats(),
    select: (res) => {
      const body = res.data as any;
      const byStatus: { status: string; count: number }[] = body?.data?.byStatus ?? [];
      return byStatus.find((s) => s.status === 'pending')?.count ?? 0;
    },
    staleTime: 30000,
  });

  const badgeCounts: Record<string, number> = {
    '/app/rents': overdueRents ?? 0,
    '/app/settlements': pendingSettlements ?? 0,
    '/app/maintenance': maintenanceCount ?? 0,
  };

  return (
    <>
      {sidebarOpen && onClose && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          'fixed top-0 left-0 z-50 h-full w-64 flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-transform duration-200 ease-in-out lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center justify-between h-14 px-4 border-b border-sidebar-border shrink-0">
          <NavLink to="/app/dashboard" className="flex items-center gap-2.5">
            <div className="bg-sidebar-primary rounded-lg p-1.5">
              <img
                src="/pwa-icon.svg"
                alt="Logo AgencePlus"
                className="h-5 w-5 rounded-md"
              />
            </div>
            <span className="font-semibold text-base tracking-tight">AgencePlus</span>
          </NavLink>
          {onClose && (
            <button
              onClick={onClose}
              className="lg:hidden p-1 rounded-md hover:bg-sidebar-accent text-sidebar-foreground/70 hover:text-sidebar-accent-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto py-2 scrollbar-none">
          <nav className="flex flex-col gap-0.5 px-2">
            {mainItems.map((item) => {
              const Icon = iconMap[item.icon];
              return (
                <NavLink
                  key={item.href}
                  to={item.href}
                  onClick={onClose}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                        : 'text-sidebar-foreground/70 hover:text-sidebar-accent-foreground hover:bg-sidebar-accent'
                    )
                  }
                >
                  {Icon && <Icon className="h-4 w-4 shrink-0" />}
                  <span className="flex-1">{item.label}</span>
                  {badgeCounts[item.href] > 0 && (
                    <span className="flex items-center justify-center min-w-[18px] h-4 px-1 rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                      {badgeCounts[item.href] > 99 ? '99+' : badgeCounts[item.href]}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-sidebar-border p-2 space-y-0.5">
          {bottomItems.map((item) => {
            const Icon = iconMap[item.icon];
            return (
              <NavLink
                key={item.href}
                to={item.href}
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'text-sidebar-foreground/70 hover:text-sidebar-accent-foreground hover:bg-sidebar-accent'
                  )
                }
              >
                {Icon && <Icon className="h-4 w-4 shrink-0" />}
                <span className="flex-1">{item.label}</span>
                {item.href === '/app/notifications' && unreadCount > 0 && (
                  <span className="flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}
          {can('view:settings') && !bottomItems.find(i => i.href === '/settings') && (
            <NavLink
              to="/app/settings"
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/70 hover:text-sidebar-accent-foreground hover:bg-sidebar-accent'
                )
              }
            >
              <Settings className="h-4 w-4 shrink-0" />
              Paramètres
            </NavLink>
          )}
        </div>
      </aside>
    </>
  );
}
