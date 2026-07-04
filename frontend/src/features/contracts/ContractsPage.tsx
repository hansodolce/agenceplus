import { useState, useCallback, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import {
  contractsApi,
  tenantsApi,
  propertiesApi,
  buildingsApi,
  ownersApi,
} from '@/services/api';
import { DataTable } from '@/components/ui/data-table';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatCurrency, formatDate, formatDateShort } from '@/lib/utils';
import type { Contract, Tenant, Owner, Property, Building, Unit } from '@/types';
import {
  Plus,
  Search,
  FileText,
  Eye,
  Pencil,
  XCircle,
  Archive,
  RefreshCw,
} from 'lucide-react';

const contractSchema = z.object({
  tenantId: z.string().min(1, 'Le locataire est requis'),
  propertyType: z.enum(['INDEPENDENT', 'BUILDING_UNIT']),
  propertyId: z.string().optional(),
  buildingId: z.string().optional(),
  unitId: z.string().optional(),
  ownerId: z.string().min(1, 'Le propriétaire est requis'),
  startDate: z.string().min(1, 'La date de début est requise'),
  endDate: z.string().min(1, 'La date de fin est requise'),
  rentAmount: z.coerce.number().min(1, 'Le montant doit être supérieur à 0'),
  chargesAmount: z.coerce.number().min(0, 'Le montant doit être positif').default(0),
  depositAmount: z.coerce.number().min(0, 'Le montant doit être positif').default(0),
  commissionPercent: z.coerce.number().min(0).max(100).optional(),
  commissionMonths: z.coerce.number().min(0).optional(),
  monthsInAdvance: z.coerce.number().min(0).max(12).optional().default(0),
  terms: z.string().optional(),
  notes: z.string().optional(),
});

type ContractFormData = z.infer<typeof contractSchema>;

const contractStatusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  ACTIVE: { label: 'Actif', variant: 'default' },
  RENEWED: { label: 'Renouvelé', variant: 'secondary' },
  TERMINATED: { label: 'Résilié', variant: 'destructive' },
  ARCHIVED: { label: 'Archivé', variant: 'outline' },
};

const statusFilterOptions = [
  { value: 'ALL', label: 'Tous les statuts' },
  { value: 'ACTIVE', label: 'Actif' },
  { value: 'TERMINATED', label: 'Résilié' },
  { value: 'ARCHIVED', label: 'Archivé' },
];

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <FileText className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">Aucun contrat</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Commencez par créer votre premier contrat de location.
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

function SearchableSelect({
  label,
  value,
  onChange,
  options,
  placeholder,
  error,
  disabled,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  required?: boolean;
}) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(
    () =>
      options.filter((opt) => opt.label.toLowerCase().includes(search.toLowerCase())),
    [options, search],
  );

  return (
    <div className="space-y-2">
      <Label>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger className={error ? 'border-destructive' : ''}>
          <SelectValue placeholder={placeholder ?? `Sélectionner ${label.toLowerCase()}`} />
        </SelectTrigger>
        <SelectContent>
          <div className="sticky top-0 z-10 bg-popover p-2" onPointerDown={(e) => e.stopPropagation()}>
            <Input
              placeholder="Rechercher..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8"
            />
          </div>
          {filtered.length === 0 ? (
            <p className="p-2 text-sm text-muted-foreground">Aucun résultat</p>
          ) : (
            filtered.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export function ContractsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [terminateDialogOpen, setTerminateDialogOpen] = useState(false);
  const [terminatingContract, setTerminatingContract] = useState<Contract | null>(null);
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);
  const [archivingContract, setArchivingContract] = useState<Contract | null>(null);
  const [tenantDialogOpen, setTenantDialogOpen] = useState(false);
  const [newTenant, setNewTenant] = useState({ firstName: '', lastName: '', phone: '', email: '' });

  const form = useForm<ContractFormData>({
    resolver: zodResolver(contractSchema),
    defaultValues: {
      tenantId: '',
      propertyType: 'INDEPENDENT',
      propertyId: '',
      buildingId: '',
      unitId: '',
      ownerId: '',
      startDate: '',
      endDate: '',
      rentAmount: 0,
      chargesAmount: 0,
      depositAmount: 0,
      commissionPercent: undefined,
      commissionMonths: undefined,
      monthsInAdvance: 0,
      terms: '',
      notes: '',
    },
  });

  const propertyType = form.watch('propertyType');
  const rentAmount = form.watch('rentAmount');
  const chargesAmount = form.watch('chargesAmount');
  const [totalAmount, setTotalAmount] = useState(0);

  useEffect(() => {
    setTotalAmount((rentAmount || 0) + (chargesAmount || 0));
  }, [rentAmount, chargesAmount]);

  const watchPropertyId = form.watch('propertyId');
  const watchBuildingId = form.watch('buildingId');
  const watchUnitId = form.watch('unitId');

  const {
    data: contracts,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['contracts', search, statusFilter],
    queryFn: () =>
      contractsApi.list({
        ...(search ? { search } : {}),
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      }),
    select: (res) => res.data.data as Contract[],
  });

  const { data: tenants } = useQuery({
    queryKey: ['tenants-list'],
    queryFn: () => tenantsApi.list({ limit: '100' }),
    select: (res) => res.data.data as Tenant[],
    enabled: dialogOpen,
  });

  const { data: properties } = useQuery({
    queryKey: ['properties-list'],
    queryFn: () => propertiesApi.list({ limit: '100' }),
    select: (res) => res.data.data as Property[],
    enabled: dialogOpen && propertyType === 'INDEPENDENT',
  });

  const { data: buildings } = useQuery({
    queryKey: ['buildings-list'],
    queryFn: () => buildingsApi.list({ limit: '100' }),
    select: (res) => res.data.data as Building[],
    enabled: dialogOpen && propertyType === 'BUILDING_UNIT',
  });

  // selectedBuildingId is derived from watchBuildingId

  const { data: units } = useQuery({
    queryKey: ['units-by-building', watchBuildingId],
    queryFn: () => buildingsApi.getUnits({ buildingId: watchBuildingId!, limit: '100' }),
    select: (res) => res.data.data as Unit[],
    enabled: dialogOpen && propertyType === 'BUILDING_UNIT' && !!watchBuildingId,
  });

  const { data: owners } = useQuery({
    queryKey: ['owners-list'],
    queryFn: () => ownersApi.list({ limit: '100' }),
    select: (res) => res.data.data as Owner[],
    enabled: dialogOpen,
  });

  useEffect(() => {
    if (propertyType === 'INDEPENDENT' && watchPropertyId && properties) {
      const prop = properties.find((p) => p.id === watchPropertyId);
      if (prop) {
        if (prop.owner?.id) form.setValue('ownerId', prop.owner.id, { shouldValidate: true });
        if (prop.rentAmount) form.setValue('rentAmount', prop.rentAmount, { shouldValidate: true });
        form.setValue('chargesAmount', prop.chargesAmount ?? 0, { shouldValidate: true });
      }
    }
  }, [watchPropertyId, properties, propertyType, form]);

  useEffect(() => {
    if (propertyType === 'BUILDING_UNIT') {
      if (watchBuildingId && buildings) {
        const building = buildings.find((b) => b.id === watchBuildingId);
        if (building && building.owner?.id) form.setValue('ownerId', building.owner.id, { shouldValidate: true });
      }
      if (watchUnitId && units) {
        const unit = units.find((u) => u.id === watchUnitId);
        if (unit) {
          if (unit.rentAmount) form.setValue('rentAmount', unit.rentAmount, { shouldValidate: true });
          form.setValue('chargesAmount', unit.chargesAmount ?? 0, { shouldValidate: true });
        }
      }
    }
  }, [watchBuildingId, watchUnitId, buildings, units, propertyType, form]);

  const tenantOptions = useMemo(
    () =>
      (tenants ?? []).map((t) => ({
        value: t.id,
        label: `${t.firstName} ${t.lastName} (${t.phone})`,
      })),
    [tenants],
  );

  const propertyOptions = useMemo(
    () =>
      (properties ?? [])
        .filter((p) => p.status !== 'occupied' || p.id === watchPropertyId)
        .map((p) => ({
          value: p.id,
          label: `${p.name} - ${p.address}`,
        })),
    [properties, watchPropertyId],
  );

  const buildingOptions = useMemo(
    () =>
      (buildings ?? []).map((b) => ({
        value: b.id,
        label: `${b.name} - ${b.address}`,
      })),
    [buildings],
  );

  const unitOptions = useMemo(
    () =>
      (units ?? [])
        .filter((u) => u.status !== 'occupied' || u.id === watchUnitId)
        .map((u) => ({
          value: u.id,
          label: `${u.name} (${u.type})`,
        })),
    [units, watchUnitId],
  );

  const ownerOptions = useMemo(
    () =>
      (owners ?? []).map((o) => ({
        value: o.id,
        label: `${o.firstName} ${o.lastName} (${o.phone})`,
      })),
    [owners],
  );

  const createMutation = useMutation({
    mutationFn: (data: ContractFormData) => {
      const payload: Record<string, unknown> = {
        tenantId: data.tenantId,
        ownerId: data.ownerId,
        startDate: data.startDate,
        endDate: data.endDate,
        rentAmount: data.rentAmount,
        chargesAmount: data.chargesAmount ?? 0,
        totalAmount: (data.rentAmount ?? 0) + (data.chargesAmount ?? 0),
        depositAmount: data.depositAmount ?? 0,
        commissionPercent: data.commissionPercent ?? 0,
        commissionMonths: data.commissionMonths ?? 0,
        monthsInAdvance: data.monthsInAdvance ?? 0,
        terms: data.terms ?? '',
        notes: data.notes ?? '',
      };
      if (data.propertyType === 'INDEPENDENT' && data.propertyId) {
        payload.propertyId = data.propertyId;
        payload.type = 'INDEPENDENT';
      } else if (data.propertyType === 'BUILDING_UNIT' && data.unitId) {
        payload.unitId = data.unitId;
        payload.buildingId = data.buildingId;
        payload.type = 'BUILDING_UNIT';
      }
      return contractsApi.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
      toast.success('Contrat créé avec succès');
      setDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors de la création du contrat');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: ContractFormData }) => {
      const payload: Record<string, unknown> = {
        tenantId: data.tenantId,
        ownerId: data.ownerId,
        startDate: data.startDate,
        endDate: data.endDate,
        rentAmount: data.rentAmount,
        chargesAmount: data.chargesAmount ?? 0,
        totalAmount: (data.rentAmount ?? 0) + (data.chargesAmount ?? 0),
        depositAmount: data.depositAmount ?? 0,
        commissionPercent: data.commissionPercent ?? 0,
        commissionMonths: data.commissionMonths ?? 0,
        monthsInAdvance: data.monthsInAdvance ?? 0,
        terms: data.terms ?? '',
        notes: data.notes ?? '',
      };
      if (data.propertyType === 'INDEPENDENT' && data.propertyId) {
        payload.propertyId = data.propertyId;
        payload.type = 'INDEPENDENT';
      } else if (data.propertyType === 'BUILDING_UNIT' && data.unitId) {
        payload.unitId = data.unitId;
        payload.buildingId = data.buildingId;
        payload.type = 'BUILDING_UNIT';
      }
      return contractsApi.update(id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
      toast.success('Contrat mis à jour avec succès');
      setDialogOpen(false);
      setEditingContract(null);
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors de la mise à jour du contrat');
    },
  });

  const terminateMutation = useMutation({
    mutationFn: (id: string) => contractsApi.terminate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
      toast.success('Contrat résilié avec succès');
      setTerminateDialogOpen(false);
      setTerminatingContract(null);
    },
    onError: () => {
      toast.error('Erreur lors de la résiliation du contrat');
    },
  });

  const createTenantMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => tenantsApi.create(data),
    onSuccess: (res) => {
      const tenantId = res.data.data.id;
      form.setValue('tenantId', tenantId, { shouldValidate: true });
      setTenantDialogOpen(false);
      setNewTenant({ firstName: '', lastName: '', phone: '', email: '' });
      queryClient.invalidateQueries({ queryKey: ['tenants-list'] });
      toast.success('Locataire créé avec succès');
    },
    onError: () => {
      toast.error("Erreur lors de la création du locataire");
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => contractsApi.archive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
      toast.success('Contrat archivé avec succès');
      setArchiveDialogOpen(false);
      setArchivingContract(null);
    },
    onError: () => {
      toast.error("Erreur lors de l'archivage du contrat");
    },
  });

  const handleCreate = () => {
    setEditingContract(null);
    form.reset({
      tenantId: '',
      propertyType: 'INDEPENDENT',
      propertyId: '',
      buildingId: '',
      unitId: '',
      ownerId: '',
      startDate: '',
      endDate: '',
      rentAmount: 0,
      chargesAmount: 0,
      depositAmount: 0,
      commissionPercent: undefined,
      commissionMonths: undefined,
      terms: '',
      notes: '',
    });
    setDialogOpen(true);
  };

  const handleEdit = (contract: Contract) => {
    setEditingContract(contract);
    form.reset({
      tenantId: contract.tenant.id,
      propertyType: (contract.type as 'INDEPENDENT' | 'BUILDING_UNIT') ?? 'INDEPENDENT',
      propertyId: contract.property?.id ?? '',
      buildingId: contract.unit?.building?.id ?? '',
      unitId: contract.unit?.id ?? '',
      ownerId: contract.owner?.id ?? '',
      startDate: contract.startDate.split('T')[0] ?? '',
      endDate: contract.endDate.split('T')[0] ?? '',
      rentAmount: contract.rentAmount,
      chargesAmount: contract.chargesAmount,
      depositAmount: contract.depositAmount,
      commissionPercent: contract.commissionPercent,
      commissionMonths: undefined,
      monthsInAdvance: 0,
      terms: '',
      notes: '',
    });
    setDialogOpen(true);
  };

  const handleTerminate = (contract: Contract) => {
    setTerminatingContract(contract);
    setTerminateDialogOpen(true);
  };

  const handleArchive = (contract: Contract) => {
    setArchivingContract(contract);
    setArchiveDialogOpen(true);
  };

  const confirmTerminate = () => {
    if (terminatingContract) {
      terminateMutation.mutate(terminatingContract.id);
    }
  };

  const confirmArchive = () => {
    if (archivingContract) {
      archiveMutation.mutate(archivingContract.id);
    }
  };

  const onSubmit = (data: ContractFormData) => {
    if (editingContract) {
      updateMutation.mutate({ id: editingContract.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const columns: ColumnDef<Contract>[] = [
    {
      accessorKey: 'reference',
      header: 'Référence',
      enableSorting: true,
      cell: ({ row }) => (
        <button
          type="button"
          className="font-medium text-primary hover:underline text-left"
          onClick={() => navigate(`/contracts/${row.original.id}`)}
        >
          {row.original.reference}
        </button>
      ),
    },
    {
      id: 'tenant',
      header: 'Locataire',
      cell: ({ row }) => (
        <span className="text-sm">
          {row.original.tenant.firstName} {row.original.tenant.lastName}
        </span>
      ),
    },
    {
      id: 'property',
      header: 'Bien / Unité',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {row.original.property?.name ?? row.original.unit?.name ?? '—'}
          {row.original.unit?.building?.name && (
            <span className="text-xs"> ({row.original.unit.building.name})</span>
          )}
        </span>
      ),
    },
    {
      accessorKey: 'rentAmount',
      header: 'Loyer',
      enableSorting: true,
      cell: ({ row }) => formatCurrency(row.original.rentAmount),
    },
    {
      id: 'status',
      header: 'Statut',
      cell: ({ row }) => {
        const config = contractStatusConfig[row.original.status];
        return (
          <Badge variant={config?.variant ?? 'outline'}>
            {config?.label ?? row.original.status}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'startDate',
      header: 'Début',
      enableSorting: true,
      cell: ({ row }) => formatDateShort(row.original.startDate),
    },
    {
      accessorKey: 'endDate',
      header: 'Fin',
      enableSorting: true,
      cell: ({ row }) => formatDateShort(row.original.endDate),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/contracts/${row.original.id}`)}
            title="Voir"
          >
            <Eye className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleEdit(row.original)}
            title="Modifier"
            disabled={row.original.status !== 'ACTIVE'}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          {row.original.status === 'ACTIVE' && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => handleTerminate(row.original)}
              title="Résilier"
            >
              <XCircle className="h-4 w-4 text-destructive" />
            </Button>
          )}
          {row.original.status === 'TERMINATED' && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => handleArchive(row.original)}
              title="Archiver"
            >
              <Archive className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6">
      <PageHeader title="Contrats" description="Gérez vos contrats de location">
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nouveau contrat
        </Button>
      </PageHeader>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Rechercher par référence ou locataire..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Tous les statuts" />
          </SelectTrigger>
          <SelectContent>
            {statusFilterOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <ErrorState
          message="Une erreur est survenue lors du chargement des contrats."
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : contracts && contracts.length === 0 ? (
        <EmptyState />
      ) : (
        <DataTable
          columns={columns}
          data={contracts ?? []}
          onSearch={handleSearchChange}
          searchPlaceholder="Rechercher par référence ou locataire..."
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingContract ? 'Modifier le contrat' : 'Nouveau contrat'}
            </DialogTitle>
            <DialogDescription>
              {editingContract
                ? 'Modifiez les informations du contrat.'
                : 'Remplissez les informations pour créer un nouveau contrat.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <SearchableSelect
                  label="Locataire"
                  value={form.watch('tenantId')}
                  onChange={(v) => form.setValue('tenantId', v, { shouldValidate: true })}
                  options={tenantOptions}
                  placeholder="Sélectionner un locataire"
                  error={form.formState.errors.tenantId?.message}
                  required
                />
              </div>
              <Button type="button" variant="outline" size="icon" className="shrink-0 mb-0.5" onClick={() => setTenantDialogOpen(true)} title="Nouveau locataire">
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-2">
              <Label>
                Type de bien <span className="text-destructive"> *</span>
              </Label>
              <div className="flex gap-4">
                <Label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    value="INDEPENDENT"
                    checked={propertyType === 'INDEPENDENT'}
                    onChange={() => form.setValue('propertyType', 'INDEPENDENT')}
                    className="text-primary"
                  />
                  Bien indépendant
                </Label>
                <Label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    value="BUILDING_UNIT"
                    checked={propertyType === 'BUILDING_UNIT'}
                    onChange={() => form.setValue('propertyType', 'BUILDING_UNIT')}
                    className="text-primary"
                  />
                  Unité dans immeuble
                </Label>
              </div>
            </div>

            {propertyType === 'INDEPENDENT' ? (
              <SearchableSelect
                label="Bien"
                value={form.watch('propertyId') ?? ''}
                onChange={(v) => form.setValue('propertyId', v, { shouldValidate: true })}
                options={propertyOptions}
                placeholder="Sélectionner un bien"
                error={form.formState.errors.propertyId?.message}
                required
              />
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <SearchableSelect
                  label="Immeuble"
                  value={form.watch('buildingId') ?? ''}
                  onChange={(v) => {
                    form.setValue('buildingId', v, { shouldValidate: true });
                    form.setValue('unitId', '');
                  }}
                  options={buildingOptions}
                  placeholder="Sélectionner un immeuble"
                  error={form.formState.errors.buildingId?.message}
                  required
                />
                <SearchableSelect
                  label="Unité"
                  value={form.watch('unitId') ?? ''}
                  onChange={(v) => form.setValue('unitId', v, { shouldValidate: true })}
                  options={unitOptions}
                  placeholder="Sélectionner une unité"
                  error={form.formState.errors.unitId?.message}
                  disabled={!watchBuildingId}
                  required
                />
              </div>
            )}

            <SearchableSelect
              label="Propriétaire"
              value={form.watch('ownerId')}
              onChange={(v) => form.setValue('ownerId', v, { shouldValidate: true })}
              options={ownerOptions}
              placeholder="Sélectionner un propriétaire"
              error={form.formState.errors.ownerId?.message}
              required
            />

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startDate">
                  Date de début <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="startDate"
                  type="date"
                  {...form.register('startDate')}
                  error={!!form.formState.errors.startDate}
                />
                {form.formState.errors.startDate && (
                  <p className="text-xs text-destructive">{form.formState.errors.startDate.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="endDate">
                  Date de fin <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="endDate"
                  type="date"
                  {...form.register('endDate')}
                  error={!!form.formState.errors.endDate}
                />
                {form.formState.errors.endDate && (
                  <p className="text-xs text-destructive">{form.formState.errors.endDate.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="rentAmount">
                  Montant du loyer <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="rentAmount"
                  type="number"
                  min="0"
                  {...form.register('rentAmount')}
                  error={!!form.formState.errors.rentAmount}
                />
                {form.formState.errors.rentAmount && (
                  <p className="text-xs text-destructive">{form.formState.errors.rentAmount.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="chargesAmount">Montant des charges</Label>
                <Input
                  id="chargesAmount"
                  type="number"
                  min="0"
                  {...form.register('chargesAmount')}
                  error={!!form.formState.errors.chargesAmount}
                />
                {form.formState.errors.chargesAmount && (
                  <p className="text-xs text-destructive">{form.formState.errors.chargesAmount.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>Montant total</Label>
                <div className="flex h-10 items-center rounded-md border bg-muted px-3 text-sm font-medium">
                  {formatCurrency(totalAmount)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="depositAmount">Dépôt de garantie</Label>
                <Input
                  id="depositAmount"
                  type="number"
                  min="0"
                  {...form.register('depositAmount')}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="commissionPercent">Commission (%)</Label>
                <Input
                  id="commissionPercent"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  {...form.register('commissionPercent')}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="commissionMonths">Mois de commission</Label>
              <Input
                id="commissionMonths"
                type="number"
                min="0"
                {...form.register('commissionMonths')}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="monthsInAdvance">Mois payés d'avance</Label>
              <Input
                id="monthsInAdvance"
                type="number"
                min="0"
                max="12"
                placeholder="0"
                {...form.register('monthsInAdvance')}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="terms">Termes et conditions</Label>
              <Textarea id="terms" {...form.register('terms')} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" {...form.register('notes')} />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setDialogOpen(false);
                  setEditingContract(null);
                  form.reset();
                }}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? 'Enregistrement...'
                  : editingContract
                    ? 'Mettre à jour'
                    : 'Créer le contrat'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={tenantDialogOpen} onOpenChange={setTenantDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nouveau locataire</DialogTitle>
            <DialogDescription>
              Créez un locataire et associez-le à ce contrat.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="tenant-firstName">Prénom <span className="text-destructive">*</span></Label>
                <Input
                  id="tenant-firstName"
                  value={newTenant.firstName}
                  onChange={(e) => setNewTenant({ ...newTenant, firstName: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tenant-lastName">Nom <span className="text-destructive">*</span></Label>
                <Input
                  id="tenant-lastName"
                  value={newTenant.lastName}
                  onChange={(e) => setNewTenant({ ...newTenant, lastName: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tenant-phone">Téléphone <span className="text-destructive">*</span></Label>
              <Input
                id="tenant-phone"
                value={newTenant.phone}
                onChange={(e) => setNewTenant({ ...newTenant, phone: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tenant-email">Email</Label>
              <Input
                id="tenant-email"
                type="email"
                value={newTenant.email}
                onChange={(e) => setNewTenant({ ...newTenant, email: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { setTenantDialogOpen(false); setNewTenant({ firstName: '', lastName: '', phone: '', email: '' }); }}>
              Annuler
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!newTenant.firstName || !newTenant.lastName || !newTenant.phone) {
                  toast.error('Veuillez remplir tous les champs obligatoires');
                  return;
                }
                const payload: Record<string, unknown> = {
                  firstName: newTenant.firstName,
                  lastName: newTenant.lastName,
                  phone: newTenant.phone,
                };
                if (newTenant.email) payload.email = newTenant.email;
                createTenantMutation.mutate(payload);
              }}
              disabled={createTenantMutation.isPending}
            >
              {createTenantMutation.isPending ? 'Création...' : 'Créer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={terminateDialogOpen} onOpenChange={setTerminateDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Résilier le contrat</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir résilier le contrat{' '}
              <strong>{terminatingContract?.reference}</strong> de{' '}
              {terminatingContract?.tenant.firstName}{' '}
              {terminatingContract?.tenant.lastName} ? Cette action peut être
              réversible via un renouvellement.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmTerminate}
              disabled={terminateMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {terminateMutation.isPending ? 'Résiliation...' : 'Résilier'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={archiveDialogOpen} onOpenChange={setArchiveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archiver le contrat</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir archiver le contrat{' '}
              <strong>{archivingContract?.reference}</strong> ? Cette action est
              irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmArchive}
              disabled={archiveMutation.isPending}
            >
              {archiveMutation.isPending ? 'Archivage...' : 'Archiver'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
