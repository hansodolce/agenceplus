import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { tenantsApi } from '@/services/api';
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
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatDate } from '@/lib/utils';
import type { Tenant } from '@/types';
import {
  Plus,
  Search,
  UserRound,
  Phone,
  Mail,
  Pencil,
  Trash2,
  RefreshCw,
} from 'lucide-react';

const tenantSchema = z.object({
  firstName: z.string().min(1, 'Le prénom est requis'),
  lastName: z.string().min(1, 'Le nom est requis'),
  email: z.string().email('Email invalide').optional().or(z.literal('')),
  phone: z.string().min(1, 'Le téléphone est requis'),
  secondaryPhone: z.string().optional(),
  address: z.string().optional(),
  cin: z.string().optional(),
  profession: z.string().optional(),
  employer: z.string().optional(),
  emergencyName: z.string().optional(),
  emergencyPhone: z.string().optional(),
  notes: z.string().optional(),
});

type TenantFormData = z.infer<typeof tenantSchema>;

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  true: { label: 'Actif', variant: 'default' },
  false: { label: 'Inactif', variant: 'secondary' },
};

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <UserRound className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">Aucun locataire</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Commencez par ajouter votre premier locataire.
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

export function TenantsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingTenant, setDeletingTenant] = useState<Tenant | null>(null);
  const [page, setPage] = useState(1);

  const form = useForm<TenantFormData>({
    resolver: zodResolver(tenantSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      secondaryPhone: '',
      address: '',
      cin: '',
      profession: '',
      employer: '',
      emergencyName: '',
      emergencyPhone: '',
      notes: '',
    },
  });

  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['tenants', search, page],
    queryFn: () =>
      tenantsApi.list({
        ...(search ? { search } : {}),
        page: String(page),
      }),
    select: (res) => res.data as { data: Tenant[]; meta: { page: number; totalPages: number; total: number } },
  });

  const tenants = response?.data;
  const meta = response?.meta;

  const createMutation = useMutation({
    mutationFn: (data: TenantFormData) => tenantsApi.create(data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] });
      toast.success('Locataire créé avec succès');
      setDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors de la création du locataire');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: TenantFormData }) =>
      tenantsApi.update(id, data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] });
      toast.success('Locataire mis à jour avec succès');
      setDialogOpen(false);
      setEditingTenant(null);
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors de la mise à jour du locataire');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tenantsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] });
      toast.success('Locataire supprimé avec succès');
      setDeleteDialogOpen(false);
      setDeletingTenant(null);
    },
    onError: () => {
      toast.error('Erreur lors de la suppression du locataire');
    },
  });

  const handleCreate = () => {
    setEditingTenant(null);
    form.reset({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      secondaryPhone: '',
      address: '',
      cin: '',
      profession: '',
      employer: '',
      emergencyName: '',
      emergencyPhone: '',
      notes: '',
    });
    setDialogOpen(true);
  };

  const handleEdit = (tenant: Tenant) => {
    setEditingTenant(tenant);
    form.reset({
      firstName: tenant.firstName,
      lastName: tenant.lastName,
      email: tenant.email ?? '',
      phone: tenant.phone,
      secondaryPhone: tenant.secondaryPhone ?? '',
      address: tenant.address ?? '',
      cin: tenant.cin ?? '',
      profession: tenant.profession ?? '',
      employer: tenant.employer ?? '',
      emergencyName: tenant.emergencyName ?? '',
      emergencyPhone: tenant.emergencyPhone ?? '',
      notes: '',
    });
    setDialogOpen(true);
  };

  const handleDelete = (tenant: Tenant) => {
    setDeletingTenant(tenant);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (deletingTenant) {
      deleteMutation.mutate(deletingTenant.id);
    }
  };

  const onSubmit = (data: TenantFormData) => {
    if (editingTenant) {
      updateMutation.mutate({ id: editingTenant.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const columns: ColumnDef<Tenant>[] = [
    {
      accessorKey: 'firstName',
      header: 'Prénom',
      enableSorting: true,
      cell: ({ row }) => (
        <button
          type="button"
          className="font-medium text-primary hover:underline text-left"
          onClick={() => navigate(`/tenants/${row.original.id}`)}
        >
          {row.original.firstName} {row.original.lastName}
        </button>
      ),
    },
    {
      accessorKey: 'lastName',
      header: 'Nom',
      enableSorting: true,
    },
    {
      accessorKey: 'phone',
      header: 'Téléphone',
      cell: ({ row }) => (
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <Phone className="h-3 w-3 shrink-0" />
          {row.original.phone}
        </div>
      ),
    },
    {
      accessorKey: 'email',
      header: 'Email',
      cell: ({ row }) =>
        row.original.email ? (
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <Mail className="h-3 w-3 shrink-0" />
            <span className="truncate max-w-[180px]">{row.original.email}</span>
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      id: 'contracts',
      header: 'Contrats',
      cell: ({ row }) => row.original._count?.contracts ?? 0,
    },
    {
      id: 'payments',
      header: 'Paiements',
      cell: ({ row }) => row.original._count?.payments ?? 0,
    },
    {
      id: 'status',
      header: 'Statut',
      cell: ({ row }) => {
        const active = row.original.isActive ?? true;
        const config = statusConfig[String(active)];
        return <Badge variant={config?.variant ?? 'outline'}>{config?.label ?? (active ? 'Actif' : 'Inactif')}</Badge>;
      },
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
      <PageHeader title="Locataires" description="Gérez vos locataires">
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nouveau locataire
        </Button>
      </PageHeader>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Rechercher par nom, téléphone ou email..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {isError ? (
        <ErrorState
          message="Une erreur est survenue lors du chargement des locataires."
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : tenants && tenants.length === 0 ? (
        <EmptyState />
      ) : (
        <DataTable
          columns={columns}
          data={tenants ?? []}
          meta={meta}
          onPageChange={setPage}
          onSearch={handleSearchChange}
          searchPlaceholder="Rechercher par nom, téléphone ou email..."
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingTenant ? 'Modifier le locataire' : 'Nouveau locataire'}
            </DialogTitle>
            <DialogDescription>
              {editingTenant
                ? "Modifiez les informations du locataire."
                : 'Remplissez les informations pour créer un nouveau locataire.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">
                  Prénom <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="firstName"
                  {...form.register('firstName')}
                  error={!!form.formState.errors.firstName}
                />
                {form.formState.errors.firstName && (
                  <p className="text-xs text-destructive">{form.formState.errors.firstName.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="lastName">
                  Nom <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="lastName"
                  {...form.register('lastName')}
                  error={!!form.formState.errors.lastName}
                />
                {form.formState.errors.lastName && (
                  <p className="text-xs text-destructive">{form.formState.errors.lastName.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  {...form.register('email')}
                  error={!!form.formState.errors.email}
                />
                {form.formState.errors.email && (
                  <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">
                  Téléphone <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="phone"
                  {...form.register('phone')}
                  error={!!form.formState.errors.phone}
                />
                {form.formState.errors.phone && (
                  <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="secondaryPhone">Téléphone secondaire</Label>
                <Input id="secondaryPhone" {...form.register('secondaryPhone')} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="cin">CIN</Label>
                <Input id="cin" {...form.register('cin')} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Adresse</Label>
              <Input id="address" {...form.register('address')} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="profession">Profession</Label>
                <Input id="profession" {...form.register('profession')} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="employer">Employeur</Label>
                <Input id="employer" {...form.register('employer')} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="emergencyName">Contact d'urgence</Label>
                <Input id="emergencyName" {...form.register('emergencyName')} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="emergencyPhone">Téléphone d'urgence</Label>
                <Input id="emergencyPhone" {...form.register('emergencyPhone')} />
              </div>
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
                  setEditingTenant(null);
                  form.reset();
                }}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? 'Enregistrement...'
                  : editingTenant
                    ? 'Mettre à jour'
                    : 'Créer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer le locataire</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer {deletingTenant?.firstName} {deletingTenant?.lastName} ?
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
