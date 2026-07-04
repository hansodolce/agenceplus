import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { inspectionsApi, propertiesApi, contractsApi, buildingsApi } from '@/services/api';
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
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate } from '@/lib/utils';
import type { Property, Contract, Building, Unit } from '@/types';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  RefreshCw,
  ClipboardCheck,
  X,
} from 'lucide-react';

interface Inspection {
  id: string;
  type: string;
  date: string;
  inspector: string;
  notes?: string;
  observations?: { description: string; severity: string }[];
  photos?: string[];
  status: string;
  property?: { id: string; name: string };
  unit?: { id: string; name: string };
  contract?: { id: string; reference: string };
  createdAt: string;
}

const inspectionSchema = z.object({
  type: z.enum(['ENTRY', 'EXIT']),
  buildingId: z.string().optional(),
  propertyId: z.string().optional(),
  unitId: z.string().optional(),
  contractId: z.string().optional(),
  date: z.string().min(1, 'La date est requise'),
  inspector: z.string().min(1, "Le nom de l'inspecteur est requis"),
  notes: z.string().optional(),
  observations: z.array(z.object({
    description: z.string().min(1, 'La description est requise'),
    severity: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  })).optional(),
  status: z.enum(['PENDING', 'COMPLETED', 'CANCELLED']).default('PENDING'),
});

type InspectionFormData = z.infer<typeof inspectionSchema>;

const typeConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  ENTRY: { label: "État d'entrée", variant: 'default' },
  EXIT: { label: 'État de sortie', variant: 'secondary' },
};

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  PENDING: { label: 'En attente', variant: 'outline' },
  COMPLETED: { label: 'Terminé', variant: 'default' },
  CANCELLED: { label: 'Annulé', variant: 'destructive' },
};

const TYPE_OPTIONS = [
  { value: 'ALL', label: 'Tous les types' },
  { value: 'ENTRY', label: "État d'entrée" },
  { value: 'EXIT', label: 'État de sortie' },
];

const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Tous les statuts' },
  { value: 'PENDING', label: 'En attente' },
  { value: 'COMPLETED', label: 'Terminé' },
  { value: 'CANCELLED', label: 'Annulé' },
];

const severityOptions = [
  { value: 'LOW', label: 'Faible' },
  { value: 'MEDIUM', label: 'Moyen' },
  { value: 'HIGH', label: 'Élevé' },
];

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <ClipboardCheck className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">Aucune inspection</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Aucune inspection enregistrée.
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

export function InspectionsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingInspection, setEditingInspection] = useState<Inspection | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingInspection, setDeletingInspection] = useState<Inspection | null>(null);

  const form = useForm<InspectionFormData>({
    resolver: zodResolver(inspectionSchema),
    defaultValues: {
      type: 'ENTRY',
      buildingId: '',
      propertyId: '',
      unitId: '',
      contractId: '',
      date: new Date().toISOString().split('T')[0],
      inspector: '',
      notes: '',
      observations: [],
      status: 'PENDING',
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'observations',
  });

  const { data: inspections, isLoading, isError, refetch } = useQuery({
    queryKey: ['inspections', search, typeFilter, statusFilter],
    queryFn: () =>
      inspectionsApi.list({
        ...(search ? { search } : {}),
        ...(typeFilter !== 'ALL' ? { type: typeFilter } : {}),
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      }),
    select: (res) => res.data.data as Inspection[],
  });

  const { data: propertiesData } = useQuery({
    queryKey: ['properties-list'],
    queryFn: () => propertiesApi.list({ limit: '100' }),
    select: (res) => res.data.data as Property[],
    enabled: dialogOpen,
  });

  const { data: contractsData } = useQuery({
    queryKey: ['contracts-list'],
    queryFn: () => contractsApi.list({ limit: '100' }),
    select: (res) => res.data.data as Contract[],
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
  const selectedType = form.watch('type');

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

  const properties = propertiesData ?? [];
  const contracts = contractsData ?? [];
  const buildings = buildingsData ?? [];
  const units = unitsData ?? [];

  useEffect(() => {
    if (selectedPropertyId || selectedUnitId) {
      if (activeContract) {
        form.setValue('contractId', activeContract.id);
      } else {
        form.setValue('contractId', '');
      }
    }
  }, [activeContract, selectedPropertyId, selectedUnitId, form]);

  const createMutation = useMutation({
    mutationFn: (data: InspectionFormData) => inspectionsApi.create(data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inspections'] });
      toast.success('Inspection créée avec succès');
      setDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast.error("Erreur lors de la création de l'inspection");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: InspectionFormData }) =>
      inspectionsApi.update(id, data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inspections'] });
      toast.success('Inspection mise à jour avec succès');
      setDialogOpen(false);
      setEditingInspection(null);
      form.reset();
    },
    onError: () => {
      toast.error("Erreur lors de la mise à jour de l'inspection");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => inspectionsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inspections'] });
      toast.success('Inspection supprimée avec succès');
      setDeleteDialogOpen(false);
      setDeletingInspection(null);
    },
    onError: () => {
      toast.error("Erreur lors de la suppression de l'inspection");
    },
  });

  const handleCreate = () => {
    setEditingInspection(null);
    form.reset({
      type: 'ENTRY',
      buildingId: '',
      propertyId: '',
      unitId: '',
      contractId: '',
      date: new Date().toISOString().split('T')[0],
      inspector: '',
      notes: '',
      observations: [],
      status: 'PENDING',
    });
    setDialogOpen(true);
  };

  const handleEdit = (inspection: Inspection) => {
    setEditingInspection(inspection);
    form.reset({
      type: inspection.type as 'ENTRY' | 'EXIT',
      buildingId: '',
      propertyId: inspection.property?.id ?? '',
      unitId: inspection.unit?.id ?? '',
      contractId: inspection.contract?.id ?? '',
      date: inspection.date.split('T')[0] ?? '',
      inspector: inspection.inspector,
      notes: inspection.notes ?? '',
      observations: (inspection.observations ?? []) as { description: string; severity: 'LOW' | 'MEDIUM' | 'HIGH' }[],
      status: inspection.status as 'PENDING' | 'COMPLETED' | 'CANCELLED',
    });
    setDialogOpen(true);
  };

  const handleDelete = (inspection: Inspection) => {
    setDeletingInspection(inspection);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (deletingInspection) deleteMutation.mutate(deletingInspection.id);
  };

  const onSubmit = (data: InspectionFormData) => {
    if (editingInspection) {
      updateMutation.mutate({ id: editingInspection.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const columns: ColumnDef<Inspection>[] = [
    {
      accessorKey: 'type',
      header: 'Type',
      cell: ({ row }) => {
        const config = typeConfig[row.original.type] ?? { label: row.original.type, variant: 'outline' as const };
        return <Badge variant={config.variant}>{config.label}</Badge>;
      },
    },
    {
      id: 'property',
      header: 'Bien / Unité',
      cell: ({ row }) => (
        <span className="text-sm">
          {row.original.property?.name ?? row.original.unit?.name ?? '—'}
        </span>
      ),
    },
    {
      accessorKey: 'date',
      header: 'Date',
      enableSorting: true,
      cell: ({ row }) => formatDate(row.original.date),
    },
    {
      accessorKey: 'inspector',
      header: 'Inspecteur',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{row.original.inspector}</span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Statut',
      cell: ({ row }) => {
        const config = statusConfig[row.original.status] ?? { label: row.original.status, variant: 'outline' as const };
        return <Badge variant={config.variant}>{config.label}</Badge>;
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => handleEdit(row.original)} title="Modifier">
            <Pencil className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => handleDelete(row.original)} title="Supprimer">
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      ),
    },
  ];

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6">
      <PageHeader title="Inspections" description="Gérez les états des lieux">
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nouvelle inspection
        </Button>
      </PageHeader>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Rechercher..." value={search} onChange={(e) => handleSearchChange(e.target.value)} className="pl-10" />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {TYPE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {STATUS_FILTER_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <ErrorState message="Une erreur est survenue lors du chargement des inspections." onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : inspections && inspections.length === 0 ? (
        <EmptyState />
      ) : (
        <DataTable columns={columns} data={inspections ?? []} onSearch={handleSearchChange} searchPlaceholder="Rechercher..." />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingInspection ? "Modifier l'inspection" : 'Nouvelle inspection'}</DialogTitle>
            <DialogDescription>
              {editingInspection ? "Modifiez les informations de l'inspection." : "Créez un nouvel état des lieux."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Type <span className="text-destructive">*</span></Label>
                <Select value={form.watch('type')} onValueChange={(v) => form.setValue('type', v as 'ENTRY' | 'EXIT')}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ENTRY">État d'entrée</SelectItem>
                    <SelectItem value="EXIT">État de sortie</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="date">Date <span className="text-destructive">*</span></Label>
                <Input id="date" type="date" {...form.register('date')} error={!!form.formState.errors.date} />
                {form.formState.errors.date && <p className="text-xs text-destructive">{form.formState.errors.date.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Immeuble</Label>
                <Select value={selectedBuildingId ?? ''} onValueChange={(v) => { form.setValue('buildingId', v); form.setValue('propertyId', ''); form.setValue('unitId', ''); form.setValue('contractId', ''); }}>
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
                <Select value={selectedPropertyId ?? ''} onValueChange={(v) => { form.setValue('propertyId', v); form.setValue('buildingId', ''); form.setValue('unitId', ''); form.setValue('contractId', ''); }}>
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
                <Select value={form.watch('unitId') ?? ''} onValueChange={(v) => { form.setValue('unitId', v); form.setValue('contractId', ''); }}>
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

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Contrat</Label>
                <Select value={form.watch('contractId') ?? ''} onValueChange={(v) => form.setValue('contractId', v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un contrat" />
                  </SelectTrigger>
                  <SelectContent>
                    {contracts.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.reference}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="inspector">Inspecteur <span className="text-destructive">*</span></Label>
              <Input id="inspector" {...form.register('inspector')} error={!!form.formState.errors.inspector} />
              {form.formState.errors.inspector && <p className="text-xs text-destructive">{form.formState.errors.inspector.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" rows={3} {...form.register('notes')} />
            </div>

            <Card>
              <CardContent className="pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Observations</Label>
                  <Button type="button" variant="outline" size="sm" onClick={() => append({ description: '', severity: 'LOW' })}>
                    <Plus className="h-4 w-4 mr-1" /> Ajouter
                  </Button>
                </div>
                {fields.map((field, index) => (
                  <div key={field.id} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
                    <div className="space-y-1">
                      <Label className="text-xs">Description</Label>
                      <Input {...form.register(`observations.${index}.description`)} placeholder="Description" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Gravité</Label>
                      <Select value={form.watch(`observations.${index}.severity`)} onValueChange={(v) => form.setValue(`observations.${index}.severity`, v as 'LOW' | 'MEDIUM' | 'HIGH')}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {severityOptions.map((o) => (
                            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            <div className="space-y-2">
              <Label>Statut</Label>
              <Select value={form.watch('status')} onValueChange={(v) => form.setValue('status', v as 'PENDING' | 'COMPLETED' | 'CANCELLED')}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PENDING">En attente</SelectItem>
                  <SelectItem value="COMPLETED">Terminé</SelectItem>
                  <SelectItem value="CANCELLED">Annulé</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setDialogOpen(false); setEditingInspection(null); form.reset(); }}>
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Enregistrement...' : editingInspection ? 'Mettre à jour' : 'Créer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer l'inspection</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer cette inspection ? Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} disabled={deleteMutation.isPending} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleteMutation.isPending ? 'Suppression...' : 'Supprimer'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
