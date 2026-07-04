import { useEffect, useRef, useState } from 'react';
import { useNotificationStore } from '@/stores/notificationStore';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Bell, CheckCheck, X } from 'lucide-react';
import { cn, formatDateShort } from '@/lib/utils';

export function NotificationDropdown() {
  const { notifications, unreadCount, loading, initialized, fetch, markAsRead, markAllAsRead } = useNotificationStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!initialized && !loading) fetch();
  }, [initialized, loading, fetch]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const typeLabel: Record<string, string> = {
    PAYMENT_RECEIVED: 'Paiement reçu',
    PAYMENT_OVERDUE: 'Paiement en retard',
    CONTRACT_EXPIRING: 'Contrat expirant',
    MAINTENANCE_ASSIGNED: 'Maintenance assignée',
    MAINTENANCE_RESOLVED: 'Maintenance résolue',
    INSPECTION_SCHEDULED: 'Inspection planifiée',
    DOCUMENT_UPLOADED: 'Document uploadé',
    SYSTEM: 'Système',
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative p-2 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-popover border rounded-lg shadow-lg z-50">
          <div className="flex items-center justify-between px-3 py-2 border-b">
            <span className="text-sm font-semibold">Notifications</span>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="flex items-center gap-1 text-xs text-primary hover:underline"
              >
                <CheckCheck className="h-3 w-3" />
                Tout marquer lu
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-muted-foreground">
              <Bell className="h-8 w-8 mb-2 opacity-40" />
              <p className="text-sm">Aucune notification</p>
            </div>
          ) : (
            <ScrollArea className="max-h-80">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => { if (!n.isRead) markAsRead(n.id); }}
                  className={cn(
                    'flex items-start gap-3 px-3 py-2.5 border-b last:border-0 cursor-pointer transition-colors hover:bg-accent/50',
                    !n.isRead && 'bg-accent/20'
                  )}
                >
                  <div className="flex-1 min-w-0">
                    <p className={cn('text-sm', !n.isRead && 'font-medium')}>{n.title}</p>
                    {n.message && (
                      <p className="text-xs text-muted-foreground truncate mt-0.5">{n.message}</p>
                    )}
                    <p className="text-[10px] text-muted-foreground/60 mt-1">
                      {typeLabel[n.type] ?? n.type} &middot; {formatDateShort(n.createdAt)}
                    </p>
                  </div>
                  {!n.isRead && <span className="h-2 w-2 rounded-full bg-primary mt-1.5 shrink-0" />}
                </div>
              ))}
            </ScrollArea>
          )}
        </div>
      )}
    </div>
  );
}
