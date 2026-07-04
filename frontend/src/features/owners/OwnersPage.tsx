import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { ownersApi, contractsApi } from '@/services/api';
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
import type { Owner } from '@/types';
import {
  Plus,
  Search,
  Users,
  Phone,
  Mail,
  Pencil,
  Trash2,
  RefreshCw,
} from 'lucide-react';

const ownerSchema = z.object({
  firstName: z.string().min(1, 'Le prénom est requis'),
  lastName: z.string().min(1, 'Le nom est requis'),
  email: z.string().email('Email invalide').optional().or(z.literal('')),
  phone: z.string().min(1, 'Le téléphone est requis'),
  secondaryPhone: z.string().optional(),
  address: z.string().optional(),
  cin: z.string().optional(),
  taxId: z.string().optional(),
  bankAccount: z.string().optional(),
  bankName: z.string().optional(),
  notes: z.string().optional(),
});

type OwnerFormData = z.infer<typeof ownerSchema>;

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  true: { label: 'Actif', variant: 'default' },
  false: { label: 'Inactif', variant: 'secondary' },
};

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <Users className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">Aucun propriétaire</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Commencez par ajouter votre premier propriétaire.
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

export function OwnersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOwner, setEditingOwner] = useState<Owner | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingOwner, setDeletingOwner] = useState<Owner | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const form = useForm<OwnerFormData>({
    resolver: zodResolver(ownerSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      secondaryPhone: '',
      address: '',
      cin: '',
      taxId: '',
      bankAccount: '',
      bankName: '',
      notes: '',
    },
  });

  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['owners', search, page],
    queryFn: () =>
      ownersApi.list({
        ...(search ? { search } : {}),
        page: String(page),
      }),
    select: (res) => res.data as { data: Owner[]; meta: { page: number; totalPages: number; total: number } },
  });

  const owners = response?.data;
  const meta = response?.meta;

  const createMutation = useMutation({
    mutationFn: (data: OwnerFormData) => ownersApi.create(data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['owners'] });
      toast.success('Propriétaire créé avec succès');
      setDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors de la création du propriétaire');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: OwnerFormData }) =>
      ownersApi.update(id, data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['owners'] });
      toast.success('Propriétaire mis à jour avec succès');
      setDialogOpen(false);
      setEditingOwner(null);
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors de la mise à jour du propriétaire');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => ownersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['owners'] });
      toast.success('Propriétaire supprimé avec succès');
      setDeleteDialogOpen(false);
      setDeletingOwner(null);
      setDeleteError(null);
    },
    onError: (error: unknown) => {
      const msg = (error as { response?: { data?: { error?: string } } })?.response?.data?.error;
      if (msg?.includes('active contracts')) {
        setDeleteError('Ce propriétaire a des contrats actifs. Vous ne pouvez pas le supprimer.');
      } else {
        toast.error('Erreur lors de la suppression du propriétaire');
      }
    },
  });

  const handleCreate = () => {
    setEditingOwner(null);
    form.reset({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      secondaryPhone: '',
      address: '',
      cin: '',
      taxId: '',
      bankAccount: '',
      bankName: '',
      notes: '',
    });
    setDialogOpen(true);
  };

  const handleEdit = (owner: Owner) => {
    setEditingOwner(owner);
    form.reset({
      firstName: owner.firstName,
      lastName: owner.lastName,
      email: owner.email ?? '',
      phone: owner.phone,
      secondaryPhone: owner.secondaryPhone ?? '',
      address: owner.address ?? '',
      cin: owner.cin ?? '',
      taxId: '',
      bankAccount: '',
      bankName: '',
      notes: '',
    });
    setDialogOpen(true);
  };

  const handleDelete = (owner: Owner) => {
    setDeletingOwner(owner);
    setDeleteError(null);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (deletingOwner) {
      deleteMutation.mutate(deletingOwner.id);
    }
  };

  const onSubmit = (data: OwnerFormData) => {
    if (editingOwner) {
      updateMutation.mutate({ id: editingOwner.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const columns: ColumnDef<Owner>[] = [
    {
      accessorKey: 'firstName',
      header: 'Prénom',
      enableSorting: true,
      cell: ({ row }) => (
        <button
          type="button"
          className="font-medium text-primary hover:underline text-left"
          onClick={() => navigate(`/owners/${row.original.id}`)}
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
      id: 'properties',
      header: 'Biens',
      cell: ({ row }) => row.original._count?.properties ?? 0,
    },
    {
      id: 'contracts',
      header: 'Contrats',
      cell: ({ row }) => row.original._count?.contracts ?? 0,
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
      <PageHeader title="Propriétaires" description="Gérez vos propriétaires">
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nouveau propriétaire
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
          message="Une erreur est survenue lors du chargement des propriétaires."
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : owners && owners.length === 0 ? (
        <EmptyState />
      ) : (
        <DataTable
          columns={columns}
          data={owners ?? []}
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
              {editingOwner ? 'Modifier le propriétaire' : 'Nouveau propriétaire'}
            </DialogTitle>
            <DialogDescription>
              {editingOwner
                ? "Modifiez les informations du propriétaire."
                : 'Remplissez les informations pour créer un nouveau propriétaire.'}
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
                <Label htmlFor="cin">CIN / NIF</Label>
                <Input id="cin" {...form.register('cin')} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Adresse</Label>
              <Input id="address" {...form.register('address')} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="taxId">Identifiant fiscal</Label>
                <Input id="taxId" {...form.register('taxId')} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bankName">Banque</Label>
                <Input id="bankName" {...form.register('bankName')} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="bankAccount">Compte bancaire</Label>
              <Input id="bankAccount" {...form.register('bankAccount')} />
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
                  setEditingOwner(null);
                  form.reset();
                }}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? 'Enregistrement...'
                  : editingOwner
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
            <AlertDialogTitle>Supprimer le propriétaire</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteError ? (
                <span className="text-destructive">{deleteError}</span>
              ) : (
                `Êtes-vous sûr de vouloir supprimer ${deletingOwner?.firstName} ${deletingOwner?.lastName} ? Cette action est irréversible.`
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleteMutation.isPending || !!deleteError}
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
