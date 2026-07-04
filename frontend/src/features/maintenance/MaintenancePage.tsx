import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { maintenanceApi, providersApi, propertiesApi, tenantsApi, buildingsApi, contractsApi } from '@/services/api';
import { DataTable } from '@/components/ui/data-table';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate, formatCurrency } from '@/lib/utils';
import type { Property, Tenant, Building, Unit } from '@/types';
import {
  Plus,
  Search,
  RefreshCw,
  Wrench,
  AlertTriangle,
  UserCheck,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

interface MaintenanceRequest {
  id: string;
  title: string;
  description?: string;
  category: string;
  priority: string;
  status: string;
  property?: { id: string; name: string };
  unit?: { id: string; name: string };
  tenant?: { id: string; firstName: string; lastName: string };
  provider?: { id: string; name: string; type: string };
  createdAt: string;
  resolvedAt?: string;
}

interface MaintenanceStats {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
}

interface Provider {
  id: string;
  name: string;
  type: string;
}

const maintenanceSchema = z.object({
  title: z.string().min(1, 'Le titre est requis'),
  description: z.string().optional(),
  category: z.string().min(1, 'La catégorie est requise'),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']),
  buildingId: z.string().optional(),
  propertyId: z.string().optional(),
  unitId: z.string().optional(),
  tenantId: z.string().optional(),
});

type MaintenanceFormData = z.infer<typeof maintenanceSchema>;

const priorityConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  LOW: { label: 'Basse', variant: 'secondary' },
  NORMAL: { label: 'Normale', variant: 'default' },
  HIGH: { label: 'Haute', variant: 'destructive' },
  URGENT: { label: 'Urgente', variant: 'destructive' },
};

const priorityColors: Record<string, string> = {
  LOW: 'bg-gray-100 text-gray-800',
  NORMAL: 'bg-blue-100 text-blue-800',
  HIGH: 'bg-orange-100 text-orange-800',
  URGENT: 'bg-red-100 text-red-800',
};

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  OPEN: { label: 'Ouvert', variant: 'outline' },
  ASSIGNED: { label: 'Assigné', variant: 'secondary' },
  IN_PROGRESS: { label: 'En cours', variant: 'default' },
  RESOLVED: { label: 'Résolu', variant: 'default' },
  CLOSED: { label: 'Fermé', variant: 'secondary' },
};

const statusColors: Record<string, string> = {
  OPEN: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  ASSIGNED: 'bg-blue-100 text-blue-800 border-blue-300',
  IN_PROGRESS: 'bg-purple-100 text-purple-800 border-purple-300',
  RESOLVED: 'bg-green-100 text-green-800 border-green-300',
  CLOSED: 'bg-gray-100 text-gray-800 border-gray-300',
};

const categoryOptions = [
  { value: 'PLUMBING', label: 'Plomberie' },
  { value: 'ELECTRICAL', label: 'Électricité' },
  { value: 'HVAC', label: 'Chauffage/Climatisation' },
  { value: 'STRUCTURAL', label: 'Structurel' },
  { value: 'APPLIANCE', label: 'Appareil électroménager' },
  { value: 'PEST_CONTROL', label: 'Lutte antiparasitaire' },
  { value: 'CLEANING', label: 'Nettoyage' },
  { value: 'OTHER', label: 'Autre' },
];

const priorityOptions = [
  { value: 'LOW', label: 'Basse' },
  { value: 'NORMAL', label: 'Normale' },
  { value: 'HIGH', label: 'Haute' },
  { value: 'URGENT', label: 'Urgente' },
];

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'Tous les statuts' },
  { value: 'OPEN', label: 'Ouvert' },
  { value: 'ASSIGNED', label: 'Assigné' },
  { value: 'IN_PROGRESS', label: 'En cours' },
  { value: 'RESOLVED', label: 'Résolu' },
  { value: 'CLOSED', label: 'Fermé' },
];

const PRIORITY_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Toutes priorités' },
  { value: 'LOW', label: 'Basse' },
  { value: 'NORMAL', label: 'Normale' },
  { value: 'HIGH', label: 'Haute' },
  { value: 'URGENT', label: 'Urgente' },
];

const CATEGORY_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Toutes catégories' },
  ...categoryOptions,
];

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <Wrench className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">Aucune demande</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Aucune demande de maintenance pour le moment.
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

export function MaintenancePage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [assigningRequest, setAssigningRequest] = useState<MaintenanceRequest | null>(null);
  const [selectedProvider, setSelectedProvider] = useState('');

  const form = useForm<MaintenanceFormData>({
    resolver: zodResolver(maintenanceSchema),
    defaultValues: {
      title: '',
      description: '',
      category: '',
      priority: 'NORMAL',
      buildingId: '',
      propertyId: '',
      unitId: '',
      tenantId: '',
    },
  });

  const { data: requests, isLoading, isError, refetch } = useQuery({
    queryKey: ['maintenance', search, statusFilter, priorityFilter, categoryFilter],
    queryFn: () =>
      maintenanceApi.list({
        ...(search ? { search } : {}),
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
        ...(priorityFilter !== 'ALL' ? { priority: priorityFilter } : {}),
        ...(categoryFilter !== 'ALL' ? { category: categoryFilter } : {}),
      }),
    select: (res) => res.data.data as MaintenanceRequest[],
  });

  const { data: stats } = useQuery({
    queryKey: ['maintenance-stats'],
    queryFn: () => maintenanceApi.getStats(),
    select: (res) => {
      const raw = res.data.data as any;
      const byStatus: { status: string; count: number }[] = raw.byStatus ?? [];
      return {
        total: raw.totalRequests ?? 0,
        open: byStatus.find((s) => s.status === 'OPEN')?.count ?? 0,
        inProgress: byStatus.find((s) => s.status === 'IN_PROGRESS')?.count ?? 0,
        resolved: byStatus.find((s) => s.status === 'RESOLVED')?.count ?? 0,
      } as MaintenanceStats;
    },
  });

  const { data: providersData } = useQuery({
    queryKey: ['providers-list'],
    queryFn: () => providersApi.list({ limit: '100' }),
    select: (res) => res.data.data as Provider[],
  });

  const { data: propertiesData } = useQuery({
    queryKey: ['properties-list'],
    queryFn: () => propertiesApi.list({ limit: '100' }),
    select: (res) => res.data.data as Property[],
    enabled: dialogOpen,
  });

  const { data: tenantsData } = useQuery({
    queryKey: ['tenants-list'],
    queryFn: () => tenantsApi.list({ limit: '100' }),
    select: (res) => res.data.data as Tenant[],
    enabled: dialogOpen,
  });

  const { data: buildingsData } = useQuery({
    queryKey: ['buildings-list'],
    queryFn: () => buildingsApi.list({ limit: '100' }),
    select: (res) => res.data.data as Building[],
    enabled: dialogOpen,
  });

  const selectedBuildingId = form.watch('buildingId');
  const selectedPropertyId = form.watch('propertyId');
  const selectedUnitId = form.watch('unitId');

  const { data: unitsData } = useQuery({
    queryKey: ['units-by-building', selectedBuildingId],
    queryFn: () => buildingsApi.getUnits({ buildingId: selectedBuildingId!, limit: '100' }),
    select: (res) => res.data.data as Unit[],
    enabled: dialogOpen && !!selectedBuildingId,
  });

  const { data: activeContract } = useQuery({
    queryKey: ['active-contract', selectedPropertyId || selectedUnitId],
    queryFn: () =>
      contractsApi.list({
        ...(selectedPropertyId ? { propertyId: selectedPropertyId } : {}),
        ...(selectedUnitId ? { unitId: selectedUnitId } : {}),
        status: 'ACTIVE',
        limit: '1',
      }),
    select: (res) => res.data.data?.[0],
    enabled: dialogOpen && (!!selectedPropertyId || !!selectedUnitId),
  });

  const providers = providersData ?? [];
  const properties = propertiesData ?? [];
  const tenants = tenantsData ?? [];
  const buildings = buildingsData ?? [];
  const units = unitsData ?? [];

  useEffect(() => {
    if (selectedPropertyId || selectedUnitId) {
      if (activeContract?.tenant) {
        form.setValue('tenantId', activeContract.tenant.id);
      }
    }
  }, [activeContract, selectedPropertyId, selectedUnitId, form]);

  const createMutation = useMutation({
    mutationFn: (data: MaintenanceFormData) => maintenanceApi.create(data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-stats'] });
      toast.success('Demande créée avec succès');
      setDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors de la création de la demande');
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => maintenanceApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-stats'] });
      toast.success('Statut mis à jour avec succès');
    },
    onError: () => {
      toast.error('Erreur lors de la mise à jour du statut');
    },
  });

  const assignMutation = useMutation({
    mutationFn: ({ id, providerId }: { id: string; providerId: string }) => maintenanceApi.assign(id, providerId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance'] });
      toast.success('Demande assignée avec succès');
      setAssignDialogOpen(false);
      setAssigningRequest(null);
      setSelectedProvider('');
    },
    onError: () => {
      toast.error("Erreur lors de l'assignation");
    },
  });

  const handleCreate = () => {
    form.reset({
      title: '',
      description: '',
      category: '',
      priority: 'NORMAL',
      buildingId: '',
      propertyId: '',
      unitId: '',
      tenantId: '',
    });
    setDialogOpen(true);
  };

  const handleAssign = (request: MaintenanceRequest) => {
    setAssigningRequest(request);
    setSelectedProvider('');
    setAssignDialogOpen(true);
  };

  const confirmAssign = () => {
    if (assigningRequest && selectedProvider) {
      assignMutation.mutate({ id: assigningRequest.id, providerId: selectedProvider });
    }
  };

  const onSubmit = (data: MaintenanceFormData) => {
    createMutation.mutate(data);
  };

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const columns: ColumnDef<MaintenanceRequest>[] = [
    {
      accessorKey: 'title',
      header: 'Titre',
      cell: ({ row }) => (
        <span className="font-medium">{row.original.title}</span>
      ),
    },
    {
      accessorKey: 'category',
      header: 'Catégorie',
      cell: ({ row }) => {
        const cat = categoryOptions.find((c) => c.value === row.original.category);
        return <Badge variant="outline">{cat?.label ?? row.original.category}</Badge>;
      },
    },
    {
      accessorKey: 'priority',
      header: 'Priorité',
      cell: ({ row }) => {
        const config = priorityConfig[row.original.priority] ?? { label: row.original.priority, variant: 'outline' as const };
        return (
          <Badge variant={config.variant} className={priorityColors[row.original.priority]}>
            {config.label}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Statut',
      cell: ({ row }) => {
        const config = statusConfig[row.original.status] ?? { label: row.original.status, variant: 'outline' as const };
        return (
          <Badge variant={config.variant} className={statusColors[row.original.status]}>
            {config.label}
          </Badge>
        );
      },
    },
    {
      id: 'provider',
      header: 'Prestataire',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {row.original.provider?.name ?? '—'}
        </span>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Date de création',
      enableSorting: true,
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          {row.original.status === 'OPEN' && (
            <Button variant="ghost" size="icon" onClick={() => handleAssign(row.original)} title="Assigner">
              <UserCheck className="h-4 w-4" />
            </Button>
          )}
          {row.original.status === 'ASSIGNED' && (
            <Button variant="ghost" size="icon" onClick={() => updateStatusMutation.mutate({ id: row.original.id, status: 'IN_PROGRESS' })} title="Commencer">
              <AlertTriangle className="h-4 w-4" />
            </Button>
          )}
          {row.original.status === 'IN_PROGRESS' && (
            <Button variant="ghost" size="icon" onClick={() => updateStatusMutation.mutate({ id: row.original.id, status: 'RESOLVED' })} title="Résoudre">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            </Button>
          )}
          {row.original.status === 'RESOLVED' && (
            <Button variant="ghost" size="icon" onClick={() => updateStatusMutation.mutate({ id: row.original.id, status: 'CLOSED' })} title="Fermer">
              <XCircle className="h-4 w-4 text-gray-500" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const isSubmitting = createMutation.isPending;

  return (
    <div className="space-y-6">
      <PageHeader title="Maintenance" description="Gérez les demandes de maintenance">
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nouvelle demande
        </Button>
      </PageHeader>

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{stats?.total ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Ouvertes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-yellow-600">{stats?.open ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">En cours</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-purple-600">{stats?.inProgress ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Résolues</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">{stats?.resolved ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Rechercher..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PRIORITY_FILTER_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CATEGORY_FILTER_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <ErrorState message="Une erreur est survenue lors du chargement des demandes." onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : requests && requests.length === 0 ? (
        <EmptyState />
      ) : (
        <DataTable
          columns={columns}
          data={requests ?? []}
          onSearch={handleSearchChange}
          searchPlaceholder="Rechercher..."
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nouvelle demande de maintenance</DialogTitle>
            <DialogDescription>
              Créez une nouvelle demande de maintenance.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Titre <span className="text-destructive">*</span></Label>
              <Input id="title" {...form.register('title')} error={!!form.formState.errors.title} />
              {form.formState.errors.title && <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Catégorie <span className="text-destructive">*</span></Label>
                <Select value={form.watch('category')} onValueChange={(v) => form.setValue('category', v)}>
                  <SelectTrigger className={form.formState.errors.category ? 'border-destructive' : ''}>
                    <SelectValue placeholder="Sélectionner" />
                  </SelectTrigger>
                  <SelectContent>
                    {categoryOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.category && <p className="text-xs text-destructive">{form.formState.errors.category.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Priorité <span className="text-destructive">*</span></Label>
                <Select value={form.watch('priority')} onValueChange={(v) => form.setValue('priority', v as MaintenanceFormData['priority'])}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {priorityOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Immeuble</Label>
                <Select value={form.watch('buildingId') ?? ''} onValueChange={(v) => { form.setValue('buildingId', v); form.setValue('propertyId', ''); form.setValue('unitId', ''); form.setValue('tenantId', ''); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un immeuble" />
                  </SelectTrigger>
                  <SelectContent>
                    {buildings.map((b) => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Bien</Label>
                <Select value={form.watch('propertyId') ?? ''} onValueChange={(v) => { form.setValue('propertyId', v); form.setValue('buildingId', ''); form.setValue('unitId', ''); form.setValue('tenantId', ''); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un bien" />
                  </SelectTrigger>
                  <SelectContent>
                    {properties.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {!!selectedBuildingId && (
              <div className="space-y-2">
                <Label>Unité</Label>
                <Select value={form.watch('unitId') ?? ''} onValueChange={(v) => { form.setValue('unitId', v); form.setValue('tenantId', ''); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner une unité" />
                  </SelectTrigger>
                  <SelectContent>
                    {units.map((u) => (
                      <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label>Locataire</Label>
              {activeContract?.tenant ? (
                <div className="flex h-10 w-full items-center rounded-md border border-input bg-muted px-3 text-sm text-muted-foreground">
                  {activeContract.tenant.firstName} {activeContract.tenant.lastName}
                </div>
              ) : (
                <Select value={form.watch('tenantId') ?? ''} onValueChange={(v) => form.setValue('tenantId', v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un locataire" />
                  </SelectTrigger>
                  <SelectContent>
                    {tenants.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.firstName} {t.lastName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" rows={3} {...form.register('description')} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setDialogOpen(false); form.reset(); }}>
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Création...' : 'Créer la demande'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assigner à un prestataire</DialogTitle>
            <DialogDescription>
              Sélectionnez un prestataire pour cette demande.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Prestataire</Label>
              <Select value={selectedProvider} onValueChange={setSelectedProvider}>
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner" />
                </SelectTrigger>
                <SelectContent>
                  {providers.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name} ({p.type})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setAssignDialogOpen(false); setAssigningRequest(null); }}>
              Annuler
            </Button>
            <Button onClick={confirmAssign} disabled={!selectedProvider || assignMutation.isPending}>
              {assignMutation.isPending ? 'Assignation...' : 'Assigner'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
