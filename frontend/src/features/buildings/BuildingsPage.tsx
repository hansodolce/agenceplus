import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { buildingsApi, ownersApi } from '@/services/api';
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
import { cn, formatDate } from '@/lib/utils';
import type { Building, Owner } from '@/types';
import {
  Plus,
  Search,
  Building2,
  MapPin,
  Pencil,
  Trash2,
  RefreshCw,
  ArrowUpDown,
} from 'lucide-react';

const buildingSchema = z.object({
  name: z.string().min(1, 'Le nom est requis'),
  description: z.string().optional(),
  address: z.string().min(1, "L'adresse est requise"),
  city: z.string().optional(),
  district: z.string().optional(),
  yearBuilt: z.coerce.number().int().positive().optional(),
  ownerId: z.string().optional(),
  notes: z.string().optional(),
});

type BuildingFormData = z.infer<typeof buildingSchema>;

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'Tous' },
  { value: 'ACTIVE', label: 'Actif' },
  { value: 'INACTIVE', label: 'Inactif' },
];

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  ACTIVE: { label: 'Actif', variant: 'default' },
  INACTIVE: { label: 'Inactif', variant: 'secondary' },
  VACANT: { label: 'Vacant', variant: 'outline' },
};

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <Building2 className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">Aucun immeuble</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Commencez par ajouter votre premier immeuble.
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

function OwnerSearchSelect({
  value,
  onChange,
  search,
  onSearchChange,
  owners,
  isLoading,
}: {
  value: string;
  onChange: (value: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  owners: Owner[];
  isLoading: boolean;
}) {
  const filtered = owners.filter(
    (o) =>
      `${o.firstName} ${o.lastName}`.toLowerCase().includes(search.toLowerCase()) ||
      o.phone?.includes(search),
  );

  return (
    <div>
      <Label htmlFor="owner-search">Propriétaire</Label>
      <Input
        id="owner-search"
        placeholder="Rechercher un propriétaire..."
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        className="mb-2"
      />
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder="Sélectionner un propriétaire" />
        </SelectTrigger>
        <SelectContent>
          {isLoading ? (
            <SelectItem value="__loading__" disabled>
              Chargement...
            </SelectItem>
          ) : filtered.length === 0 ? (
            <SelectItem value="__none__" disabled>
              Aucun propriétaire trouvé
            </SelectItem>
          ) : (
            filtered.map((owner) => (
              <SelectItem key={owner.id} value={owner.id}>
                {owner.firstName} {owner.lastName} {owner.phone ? `- ${owner.phone}` : ''}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    </div>
  );
}

export function BuildingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBuilding, setEditingBuilding] = useState<Building | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingBuilding, setDeletingBuilding] = useState<Building | null>(null);
  const [ownerSearch, setOwnerSearch] = useState('');
  const [ownerDialogOpen, setOwnerDialogOpen] = useState(false);
  const [newOwner, setNewOwner] = useState({ firstName: '', lastName: '', phone: '', email: '' });

  const form = useForm<BuildingFormData>({
    resolver: zodResolver(buildingSchema),
    defaultValues: {
      name: '',
      description: '',
      address: '',
      city: '',
      district: '',
      yearBuilt: undefined,
      ownerId: '',
      notes: '',
    },
  });

  const {
    data: buildings,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['buildings', search, statusFilter],
    queryFn: () =>
      buildingsApi.list({
        ...(search ? { search } : {}),
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      }),
    select: (res) => res.data.data as Building[],
  });

  const { data: ownersData } = useQuery({
    queryKey: ['owners-for-select'],
    queryFn: () => ownersApi.list({ limit: '100' }),
    select: (res) => res.data.data as Owner[],
  });

  const owners = ownersData ?? [];

  const createMutation = useMutation({
    mutationFn: (data: BuildingFormData) => buildingsApi.create(data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['buildings'] });
      toast.success('Immeuble créé avec succès');
      setDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast.error("Erreur lors de la création de l'immeuble");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: BuildingFormData }) =>
      buildingsApi.update(id, data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['buildings'] });
      toast.success('Immeuble mis à jour avec succès');
      setDialogOpen(false);
      setEditingBuilding(null);
      form.reset();
    },
    onError: () => {
      toast.error("Erreur lors de la mise à jour de l'immeuble");
    },
  });

  const createOwnerMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => ownersApi.create(data),
    onSuccess: (res) => {
      const ownerId = res.data.data.id;
      form.setValue('ownerId', ownerId);
      setOwnerDialogOpen(false);
      setNewOwner({ firstName: '', lastName: '', phone: '', email: '' });
      queryClient.invalidateQueries({ queryKey: ['owners-for-select'] });
      toast.success('Propriétaire créé avec succès');
    },
    onError: () => {
      toast.error("Erreur lors de la création du propriétaire");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => buildingsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['buildings'] });
      toast.success('Immeuble supprimé avec succès');
      setDeleteDialogOpen(false);
      setDeletingBuilding(null);
    },
    onError: () => {
      toast.error("Erreur lors de la suppression de l'immeuble");
    },
  });

  const handleCreate = () => {
    setEditingBuilding(null);
    form.reset({
      name: '',
      description: '',
      address: '',
      city: '',
      district: '',
      yearBuilt: undefined,
      ownerId: '',
      notes: '',
    });
    setOwnerSearch('');
    setDialogOpen(true);
  };

  const handleEdit = (building: Building) => {
    setEditingBuilding(building);
    form.reset({
      name: building.name,
      description: building.description ?? '',
      address: building.address,
      city: building.city ?? '',
      district: '',
      yearBuilt: undefined,
      ownerId: building.owner?.id ?? '',
      notes: '',
    });
    setOwnerSearch('');
    setDialogOpen(true);
  };

  const handleDelete = (building: Building) => {
    setDeletingBuilding(building);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (deletingBuilding) {
      deleteMutation.mutate(deletingBuilding.id);
    }
  };

  const onSubmit = (data: BuildingFormData) => {
    if (editingBuilding) {
      updateMutation.mutate({ id: editingBuilding.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const columns: ColumnDef<Building>[] = [
    {
      accessorKey: 'name',
      header: 'Nom',
      enableSorting: true,
      cell: ({ row }) => (
        <button
          type="button"
          className="font-medium text-primary hover:underline text-left"
          onClick={() => navigate(`/buildings/${row.original.id}`)}
        >
          {row.original.name}
        </button>
      ),
    },
    {
      accessorKey: 'address',
      header: 'Adresse',
      cell: ({ row }) => (
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <MapPin className="h-3 w-3 shrink-0" />
          <span className="truncate max-w-[200px]">{row.original.address}</span>
        </div>
      ),
    },
    {
      accessorKey: 'city',
      header: 'Ville',
      enableSorting: true,
    },
    {
      id: 'floors',
      header: 'Étages',
      cell: ({ row }) => row.original._count?.floors ?? row.original.totalFloors ?? 0,
    },
    {
      id: 'units',
      header: 'Unités',
      cell: ({ row }) => row.original._count?.units ?? row.original.totalUnits ?? 0,
    },
    {
      accessorKey: 'status',
      header: 'Statut',
      cell: ({ row }) => {
        const config = statusConfig[row.original.status] ?? {
          label: row.original.status,
          variant: 'outline' as const,
        };
        return <Badge variant={config.variant}>{config.label}</Badge>;
      },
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
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleEdit(row.original)}
            title="Modifier"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleDelete(row.original)}
            title="Supprimer"
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      ),
    },
  ];

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6">
      <PageHeader title="Immeubles" description="Gérez vos immeubles">
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nouvel immeuble
        </Button>
      </PageHeader>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Rechercher par nom ou ville..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[140px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <ErrorState
          message="Une erreur est survenue lors du chargement des immeubles."
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : buildings && buildings.length === 0 ? (
        <EmptyState />
      ) : (
        <DataTable
          columns={columns}
          data={buildings ?? []}
          onSearch={handleSearchChange}
          searchPlaceholder="Rechercher par nom ou ville..."
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingBuilding ? "Modifier l'immeuble" : 'Nouvel immeuble'}
            </DialogTitle>
            <DialogDescription>
              {editingBuilding
                ? "Modifiez les informations de l'immeuble."
                : 'Remplissez les informations pour créer un nouvel immeuble.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">
                  Nom <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name"
                  {...form.register('name')}
                  error={!!form.formState.errors.name}
                />
                {form.formState.errors.name && (
                  <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="city">Ville</Label>
                <Input id="city" {...form.register('city')} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">
                Adresse <span className="text-destructive">*</span>
              </Label>
              <Input
                id="address"
                {...form.register('address')}
                error={!!form.formState.errors.address}
              />
              {form.formState.errors.address && (
                <p className="text-xs text-destructive">{form.formState.errors.address.message}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="district">Quartier</Label>
                <Input id="district" {...form.register('district')} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="yearBuilt">Année de construction</Label>
                <Input
                  id="yearBuilt"
                  type="number"
                  {...form.register('yearBuilt')}
                />
                {form.formState.errors.yearBuilt && (
                  <p className="text-xs text-destructive">{form.formState.errors.yearBuilt.message}</p>
                )}
              </div>
            </div>

            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <OwnerSearchSelect
                  value={form.watch('ownerId') ?? ''}
                  onChange={(v) => form.setValue('ownerId', v)}
                  search={ownerSearch}
                  onSearchChange={setOwnerSearch}
                  owners={owners}
                  isLoading={false}
                />
              </div>
              <Button type="button" variant="outline" size="icon" className="shrink-0 mb-0.5" onClick={() => setOwnerDialogOpen(true)} title="Nouveau propriétaire">
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" {...form.register('description')} />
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
                  setEditingBuilding(null);
                  form.reset();
                }}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? 'Enregistrement...'
                  : editingBuilding
                    ? 'Mettre à jour'
                    : 'Créer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={ownerDialogOpen} onOpenChange={setOwnerDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nouveau propriétaire</DialogTitle>
            <DialogDescription>
              Créez un propriétaire et associez-le à cet immeuble.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="owner-firstName">Prénom <span className="text-destructive">*</span></Label>
                <Input
                  id="owner-firstName"
                  value={newOwner.firstName}
                  onChange={(e) => setNewOwner({ ...newOwner, firstName: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="owner-lastName">Nom <span className="text-destructive">*</span></Label>
                <Input
                  id="owner-lastName"
                  value={newOwner.lastName}
                  onChange={(e) => setNewOwner({ ...newOwner, lastName: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="owner-phone">Téléphone <span className="text-destructive">*</span></Label>
              <Input
                id="owner-phone"
                value={newOwner.phone}
                onChange={(e) => setNewOwner({ ...newOwner, phone: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="owner-email">Email</Label>
              <Input
                id="owner-email"
                type="email"
                value={newOwner.email}
                onChange={(e) => setNewOwner({ ...newOwner, email: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { setOwnerDialogOpen(false); setNewOwner({ firstName: '', lastName: '', phone: '', email: '' }); }}>
              Annuler
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!newOwner.firstName || !newOwner.lastName || !newOwner.phone) {
                  toast.error('Veuillez remplir tous les champs obligatoires');
                  return;
                }
                const payload: Record<string, unknown> = {
                  firstName: newOwner.firstName,
                  lastName: newOwner.lastName,
                  phone: newOwner.phone,
                };
                if (newOwner.email) payload.email = newOwner.email;
                createOwnerMutation.mutate(payload);
              }}
              disabled={createOwnerMutation.isPending}
            >
              {createOwnerMutation.isPending ? 'Création...' : 'Créer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer l'immeuble</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer l'immeuble "{deletingBuilding?.name}" ?
              Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? 'Suppression...' : 'Supprimer'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
