import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { notificationsApi } from '@/services/api';
import { useNotificationStore, type Notification } from '@/stores/notificationStore';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Bell,
  Receipt,
  FileText,
  Wrench,
  ClipboardList,
  UserPlus,
  Handshake,
  BarChart3,
  Settings,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Info,
} from 'lucide-react';

const typeIcons: Record<string, React.FC<{ className?: string }>> = {
  PAYMENT_RECEIVED: Receipt,
  PAYMENT_OVERDUE: Receipt,
  CONTRACT_EXPIRING: FileText,
  MAINTENANCE_ASSIGNED: Wrench,
  MAINTENANCE_RESOLVED: Wrench,
  INSPECTION_SCHEDULED: ClipboardList,
  NEW_TENANT: UserPlus,
  NEW_OWNER: Handshake,
  SETTLEMENT_READY: BarChart3,
  SYSTEM: Settings,
};

const typeToPath: Record<string, (data: Record<string, unknown>) => string> = {
  PAYMENT_RECEIVED: () => '/rents',
  PAYMENT_OVERDUE: () => '/rents',
  CONTRACT_EXPIRING: (d) => d.contractId ? `/contracts/${d.contractId}` : '/contracts',
  MAINTENANCE_ASSIGNED: (d) => d.maintenanceId ? `/maintenance/${d.maintenanceId}` : '/maintenance',
  MAINTENANCE_RESOLVED: (d) => d.maintenanceId ? `/maintenance/${d.maintenanceId}` : '/maintenance',
  INSPECTION_SCHEDULED: (d) => d.inspectionId ? `/inspections/${d.inspectionId}` : '/inspections',
  NEW_TENANT: (d) => d.tenantId ? `/tenants/${d.tenantId}` : '/tenants',
  NEW_OWNER: (d) => d.ownerId ? `/owners/${d.ownerId}` : '/owners',
  SETTLEMENT_READY: () => '/settlements',
};

function formatRelativeTime(dateStr: string): string {
  const now = Date.now();
  const date = new Date(dateStr).getTime();
  const diffMs = now - date;
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 60) return 'À l\'instant';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `Il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Il y a ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `Il y a ${days} j`;
  const months = Math.floor(days / 30);
  if (months < 12) return `Il y a ${months} mois`;
  const years = Math.floor(months / 12);
  return `Il y a ${years} an`;
}

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-16 text-center">
        <Bell className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">Aucune notification</h3>
        <p className="mt-2 text-sm text-muted-foreground max-w-sm">
          Vous n'avez aucune notification pour le moment. Les nouvelles notifications apparaîtront ici.
        </p>
      </CardContent>
    </Card>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <p className="text-sm text-destructive">{message}</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Réessayer
        </Button>
      </CardContent>
    </Card>
  );
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(1);
  const limit = 20;

  const { markAsRead, markAllAsRead } = useNotificationStore();

  const queryParams: Record<string, string> = {
    page: String(page),
    limit: String(limit),
  };
  if (tab === 'unread') queryParams.unreadOnly = 'true';

  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['notifications', queryParams],
    queryFn: () => notificationsApi.list(queryParams),
    select: (res) => ({
      data: res.data.data as Notification[],
      meta: res.data.meta as { page: number; limit: number; total: number; totalPages: number },
    }),
  });

  useEffect(() => {
    setPage(1);
  }, [tab]);

  const handleClick = useCallback(async (notification: Notification) => {
    if (!notification.isRead) {
      await markAsRead(notification.id);
    }
    const pathBuilder = typeToPath[notification.type];
    if (pathBuilder) {
      const path = pathBuilder((notification.data ?? {}) as Record<string, unknown>);
      navigate(path);
    }
  }, [markAsRead, navigate]);

  const handlePageChange = (p: number) => setPage(p);

  const notifications = response?.data ?? [];
  const meta = response?.meta;
  const totalPages = meta?.totalPages ?? 1;
  const total = meta?.total ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Consultez et gérez vos notifications"
      >
        <Button
          variant="outline"
          size="sm"
          onClick={markAllAsRead}
          disabled={notifications.every((n) => n.isRead)}
        >
          <CheckCheck className="mr-2 h-4 w-4" />
          Tout marquer comme lu
        </Button>
      </PageHeader>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all" className="relative">
            Toutes
            {total > 0 && (
              <Badge variant="secondary" className="ml-2 text-xs px-1.5 py-0">
                {total}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="unread" className="relative">
            Non lues
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {isError ? (
        <ErrorState message="Une erreur est survenue lors du chargement des notifications." onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-lg" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <div className="space-y-2">
            {notifications.map((notification) => {
              const Icon = typeIcons[notification.type] ?? Info;
              return (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => handleClick(notification)}
                  className={`w-full text-left transition-colors rounded-lg border ${
                    notification.isRead
                      ? 'bg-card border-border hover:bg-muted/50'
                      : 'bg-muted/40 border-primary/20 hover:bg-muted/60'
                  }`}
                >
                  <div className="flex items-start gap-4 p-4">
                    <div className={`shrink-0 rounded-lg p-2 ${
                      notification.isRead
                        ? 'bg-muted text-muted-foreground'
                        : 'bg-primary/10 text-primary'
                    }`}>
                      {Icon && <Icon className="h-5 w-5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-sm font-medium truncate ${
                          notification.isRead ? 'text-foreground' : 'text-foreground font-semibold'
                        }`}>
                          {notification.title}
                        </p>
                        <span className="shrink-0 text-xs text-muted-foreground whitespace-nowrap">
                          {formatRelativeTime(notification.createdAt)}
                        </span>
                      </div>
                      {notification.message && (
                        <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                          {notification.message}
                        </p>
                      )}
                      <div className="mt-2 flex items-center gap-2">
                        {!notification.isRead && (
                          <Badge variant="default" className="text-xs h-5">
                            Nouveau
                          </Badge>
                        )}
                        <Badge variant={notification.isRead ? 'outline' : 'secondary'} className="text-xs h-5">
                          {notification.isRead ? 'Lu' : 'Non lu'}
                        </Badge>
                      </div>
                    </div>
                    {!notification.isRead && (
                      <div className="shrink-0 flex items-center">
                        <span className="h-2 w-2 rounded-full bg-primary" />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-sm text-muted-foreground">
                Page {page} sur {totalPages} ({total} notifications)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(page - 1)}
                  disabled={page <= 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(page + 1)}
                  disabled={page >= totalPages}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
