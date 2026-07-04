import { useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { activityApi } from '@/services/api';
import { DataTable } from '@/components/ui/data-table';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateShort } from '@/lib/utils';
import { Search, Filter, Eye, Activity, RefreshCw } from 'lucide-react';

interface ActivityEntry {
  id: string;
  user?: { id: string; firstName: string; lastName: string; email: string };
  action: string;
  entity: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ip?: string;
  createdAt: string;
}

const actionLabels: Record<string, string> = {
  CREATE: 'Création',
  UPDATE: 'Modification',
  DELETE: 'Suppression',
  LOGIN: 'Connexion',
  LOGOUT: 'Déconnexion',
  ARCHIVE: 'Archivage',
  RESTORE: 'Restauration',
  TERMINATE: 'Résiliation',
  RENEW: 'Renouvellement',
  ASSIGN: 'Assignation',
  STATUS_CHANGE: 'Changement de statut',
  PAYMENT: 'Paiement',
  EXPORT: 'Export',
};

const entityLabels: Record<string, string> = {
  BUILDING: 'Immeuble',
  PROPERTY: 'Bien',
  OWNER: 'Propriétaire',
  TENANT: 'Locataire',
  CONTRACT: 'Contrat',
  PAYMENT: 'Paiement',
  COMMISSION: 'Commission',
  SETTLEMENT: 'Reversement',
  MAINTENANCE: 'Maintenance',
  PROVIDER: 'Prestataire',
  INSPECTION: 'État des lieux',
  DOCUMENT: 'Document',
  AGENCY: 'Agence',
  USER: 'Utilisateur',
  SETTINGS: 'Paramètres',
  CHARGE: 'Charge',
};

const actionColors: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  CREATE: 'default',
  UPDATE: 'secondary',
  DELETE: 'destructive',
  LOGIN: 'outline',
  LOGOUT: 'outline',
};

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <Activity className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">Aucune activité</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Aucune activité enregistrée pour le moment.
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
          <RefreshCw className="mr-2 h-4 w-4" />
          Réessayer
        </Button>
      </CardContent>
    </Card>
  );
}

interface DetailDialogProps {
  entry: ActivityEntry | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function DetailDialog({ entry, open, onOpenChange }: DetailDialogProps) {
  if (!entry) return null;

  const renderDiff = (oldVals?: Record<string, unknown>, newVals?: Record<string, unknown>) => {
    if (!oldVals && !newVals) return <p className="text-sm text-muted-foreground">Aucune donnée disponible</p>;

    const allKeys = new Set([
      ...Object.keys(oldVals ?? {}),
      ...Object.keys(newVals ?? {}),
    ]);

    if (allKeys.size === 0) {
      return <p className="text-sm text-muted-foreground">Aucune donnée disponible</p>;
    }

    return (
      <div className="space-y-3">
        {Array.from(allKeys).map((key) => {
          const oldVal = oldVals?.[key];
          const newVal = newVals?.[key];
          const changed = JSON.stringify(oldVal) !== JSON.stringify(newVal);

          return (
            <div key={key} className="grid grid-cols-3 gap-2 text-sm">
              <span className="font-medium text-muted-foreground capitalize">{key}</span>
              <span className={changed ? 'text-destructive line-through' : 'text-muted-foreground'}>
                {oldVal !== undefined ? String(oldVal) : '—'}
              </span>
              <span className={changed ? 'text-green-600 font-medium' : 'text-muted-foreground'}>
                {newVal !== undefined ? String(newVal) : '—'}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Détails de l'activité</DialogTitle>
          <DialogDescription>
            {actionLabels[entry.action] || entry.action} — {entityLabels[entry.entity] || entry.entity}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="text-xs font-medium text-muted-foreground">Utilisateur</span>
              <p className="text-sm">
                {entry.user ? `${entry.user.firstName} ${entry.user.lastName}` : 'Système'}
              </p>
              <p className="text-xs text-muted-foreground">
                {entry.user?.email || '—'}
              </p>
            </div>
            <div>
              <span className="text-xs font-medium text-muted-foreground">Date</span>
              <p className="text-sm">{formatDateShort(entry.createdAt)}</p>
            </div>
            <div>
              <span className="text-xs font-medium text-muted-foreground">Adresse IP</span>
              <p className="text-sm">{entry.ip || '—'}</p>
            </div>
            <div>
              <span className="text-xs font-medium text-muted-foreground">Entité</span>
              <p className="text-sm">{entityLabels[entry.entity] || entry.entity}</p>
            </div>
          </div>

          {entry.metadata && Object.keys(entry.metadata).length > 0 && (
            <div>
              <span className="text-xs font-medium text-muted-foreground">Métadonnées</span>
              <pre className="mt-1 text-xs bg-muted p-3 rounded-md overflow-x-auto">
                {JSON.stringify(entry.metadata, null, 2)}
              </pre>
            </div>
          )}

          {(entry.oldValues || entry.newValues) && (
            <div>
              <span className="text-xs font-medium text-muted-foreground">Modifications</span>
              <div className="mt-2 border rounded-md p-3 bg-muted/30">
                <div className="grid grid-cols-3 gap-2 pb-2 border-b mb-2 text-xs font-medium text-muted-foreground">
                  <span>Champ</span>
                  <span>Ancienne valeur</span>
                  <span>Nouvelle valeur</span>
                </div>
                {renderDiff(entry.oldValues, entry.newValues)}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ActivityPage() {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedEntry, setSelectedEntry] = useState<ActivityEntry | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const queryParams: Record<string, string> = {};
  if (search) queryParams.search = search;
  if (actionFilter) queryParams.action = actionFilter;
  if (entityFilter) queryParams.entity = entityFilter;
  queryParams.page = String(page);
  queryParams.limit = '20';

  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['activity', queryParams],
    queryFn: () => activityApi.list(queryParams),
    select: (res) => ({
      data: res.data.data as ActivityEntry[],
      meta: res.data.meta as { page: number; limit: number; total: number; totalPages: number },
    }),
  });

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const handlePageChange = (p: number) => {
    setPage(p);
  };

  const handleViewDetail = (entry: ActivityEntry) => {
    setSelectedEntry(entry);
    setDetailOpen(true);
  };

  const columns: ColumnDef<ActivityEntry>[] = [
    {
      accessorKey: 'user',
      header: 'Utilisateur',
      cell: ({ row }) => (
        <span className="text-sm font-medium">
          {row.original.user ? `${row.original.user.firstName} ${row.original.user.lastName}` : 'Système'}
        </span>
      ),
    },
    {
      accessorKey: 'action',
      header: 'Action',
      cell: ({ row }) => {
        const action = row.original.action;
        return (
          <Badge variant={actionColors[action] ?? 'secondary'}>
            {actionLabels[action] || action}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'entity',
      header: 'Entité',
      cell: ({ row }) => (
        <span className="text-sm">{entityLabels[row.original.entity] || row.original.entity}</span>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Date',
      enableSorting: true,
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{formatDateShort(row.original.createdAt)}</span>
      ),
    },
    {
      accessorKey: 'ip',
      header: 'IP',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{row.original.ip || '—'}</span>
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => handleViewDetail(row.original)}
          title="Voir les détails"
        >
          <Eye className="h-4 w-4" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Activité" description="Journal des activités de l'agence" />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Rechercher par nom d'utilisateur..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>

        <Select value={actionFilter} onValueChange={(v) => { setActionFilter(v); setPage(1); }}>
          <SelectTrigger className="w-[160px]">
            <Filter className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Action" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les actions</SelectItem>
            {Object.entries(actionLabels).map(([key, label]) => (
              <SelectItem key={key} value={key}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={entityFilter} onValueChange={(v) => { setEntityFilter(v); setPage(1); }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Entité" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les entités</SelectItem>
            {Object.entries(entityLabels).map(([key, label]) => (
              <SelectItem key={key} value={key}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <ErrorState message="Une erreur est survenue lors du chargement des activités." onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : response && response.data.length === 0 ? (
        <EmptyState />
      ) : (
        <DataTable
          columns={columns}
          data={response?.data ?? []}
          meta={response?.meta}
          onPageChange={handlePageChange}
        />
      )}

      <DetailDialog entry={selectedEntry} open={detailOpen} onOpenChange={setDetailOpen} />
    </div>
  );
}
