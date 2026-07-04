import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { providersApi } from '@/services/api';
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
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  RefreshCw,
  Building2,
  Phone,
  Mail,
} from 'lucide-react';

interface Provider {
  id: string;
  name: string;
  type: string;
  phone: string;
  email?: string;
  address?: string;
  specialties?: string[];
  isActive: boolean;
  createdAt: string;
}

const providerSchema = z.object({
  name: z.string().min(1, 'Le nom est requis'),
  type: z.string().min(1, 'Le type est requis'),
  phone: z.string().min(1, 'Le téléphone est requis'),
  email: z.string().email('Email invalide').optional().or(z.literal('')),
  address: z.string().optional(),
  specialties: z.string().optional(),
});

type ProviderFormData = z.infer<typeof providerSchema>;

const typeOptions = [
  { value: 'ELECTRICIAN', label: 'Électricien' },
  { value: 'PLUMBER', label: 'Plombier' },
  { value: 'HVAC', label: 'Chauffage/Climatisation' },
  { value: 'MASON', label: 'Maçon' },
  { value: 'CARPENTER', label: 'Menuisier' },
  { value: 'GENERAL', label: 'Général' },
  { value: 'OTHER', label: 'Autre' },
];

const typeConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  ELECTRICIAN: { label: 'Électricien', variant: 'default' },
  PLUMBER: { label: 'Plombier', variant: 'secondary' },
  HVAC: { label: 'HVAC', variant: 'outline' },
  MASON: { label: 'Maçon', variant: 'default' },
  CARPENTER: { label: 'Menuisier', variant: 'secondary' },
  GENERAL: { label: 'Général', variant: 'outline' },
  OTHER: { label: 'Autre', variant: 'outline' },
};

const TYPE_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Tous les types' },
  ...typeOptions,
];

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <Building2 className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">Aucun prestataire</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Ajoutez votre premier prestataire de maintenance.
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

export function ProvidersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState<Provider | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingProvider, setDeletingProvider] = useState<Provider | null>(null);

  const form = useForm<ProviderFormData>({
    resolver: zodResolver(providerSchema),
    defaultValues: {
      name: '',
      type: '',
      phone: '',
      email: '',
      address: '',
      specialties: '',
    },
  });

  const { data: providers, isLoading, isError, refetch } = useQuery({
    queryKey: ['providers', search, typeFilter],
    queryFn: () =>
      providersApi.list({
        ...(search ? { search } : {}),
        ...(typeFilter !== 'ALL' ? { type: typeFilter } : {}),
      }),
    select: (res) => res.data.data as Provider[],
  });

  const createMutation = useMutation({
    mutationFn: (data: ProviderFormData) => providersApi.create(data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['providers'] });
      toast.success('Prestataire créé avec succès');
      setDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors de la création du prestataire');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: ProviderFormData }) =>
      providersApi.update(id, data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['providers'] });
      toast.success('Prestataire mis à jour avec succès');
      setDialogOpen(false);
      setEditingProvider(null);
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors de la mise à jour du prestataire');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => providersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['providers'] });
      toast.success('Prestataire supprimé avec succès');
      setDeleteDialogOpen(false);
      setDeletingProvider(null);
    },
    onError: () => {
      toast.error('Erreur lors de la suppression du prestataire');
    },
  });

  const handleCreate = () => {
    setEditingProvider(null);
    form.reset({ name: '', type: '', phone: '', email: '', address: '', specialties: '' });
    setDialogOpen(true);
  };

  const handleEdit = (provider: Provider) => {
    setEditingProvider(provider);
    form.reset({
      name: provider.name,
      type: provider.type,
      phone: provider.phone,
      email: provider.email ?? '',
      address: provider.address ?? '',
      specialties: provider.specialties?.join(', ') ?? '',
    });
    setDialogOpen(true);
  };

  const handleDelete = (provider: Provider) => {
    setDeletingProvider(provider);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (deletingProvider) deleteMutation.mutate(deletingProvider.id);
  };

  const onSubmit = (data: ProviderFormData) => {
    const payload = {
      ...data,
      specialties: data.specialties ? data.specialties.split(',').map((s) => s.trim()) : [],
    };
    if (editingProvider) {
      updateMutation.mutate({ id: editingProvider.id, data: payload as unknown as ProviderFormData });
    } else {
      createMutation.mutate(payload as unknown as ProviderFormData);
    }
  };

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const columns: ColumnDef<Provider>[] = [
    {
      accessorKey: 'name',
      header: 'Nom',
      enableSorting: true,
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      accessorKey: 'type',
      header: 'Type',
      cell: ({ row }) => {
        const config = typeConfig[row.original.type] ?? { label: row.original.type, variant: 'outline' as const };
        return <Badge variant={config.variant}>{config.label}</Badge>;
      },
    },
    {
      accessorKey: 'phone',
      header: 'Téléphone',
      cell: ({ row }) => (
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <Phone className="h-3 w-3" />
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
            <Mail className="h-3 w-3" />
            <span className="truncate max-w-[180px]">{row.original.email}</span>
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      id: 'status',
      header: 'Statut',
      cell: ({ row }) => (
        <Badge variant={row.original.isActive ? 'default' : 'secondary'}>
          {row.original.isActive ? 'Actif' : 'Inactif'}
        </Badge>
      ),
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
      <PageHeader title="Prestataires" description="Gérez vos prestataires de maintenance">
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nouveau prestataire
        </Button>
      </PageHeader>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Rechercher par nom..." value={search} onChange={(e) => handleSearchChange(e.target.value)} className="pl-10" />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TYPE_FILTER_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <ErrorState message="Une erreur est survenue lors du chargement des prestataires." onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : providers && providers.length === 0 ? (
        <EmptyState />
      ) : (
        <DataTable columns={columns} data={providers ?? []} onSearch={handleSearchChange} searchPlaceholder="Rechercher par nom..." />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingProvider ? 'Modifier le prestataire' : 'Nouveau prestataire'}</DialogTitle>
            <DialogDescription>
              {editingProvider ? 'Modifiez les informations du prestataire.' : 'Remplissez les informations pour créer un nouveau prestataire.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nom <span className="text-destructive">*</span></Label>
                <Input id="name" {...form.register('name')} error={!!form.formState.errors.name} />
                {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Type <span className="text-destructive">*</span></Label>
                <Select value={form.watch('type')} onValueChange={(v) => form.setValue('type', v)}>
                  <SelectTrigger className={form.formState.errors.type ? 'border-destructive' : ''}>
                    <SelectValue placeholder="Sélectionner" />
                  </SelectTrigger>
                  <SelectContent>
                    {typeOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.type && <p className="text-xs text-destructive">{form.formState.errors.type.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Téléphone <span className="text-destructive">*</span></Label>
                <Input id="phone" {...form.register('phone')} error={!!form.formState.errors.phone} />
                {form.formState.errors.phone && <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" {...form.register('email')} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Adresse</Label>
              <Input id="address" {...form.register('address')} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="specialties">Spécialités (séparées par des virgules)</Label>
              <Input id="specialties" {...form.register('specialties')} placeholder="Plomberie, Électricité, Peinture" />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setDialogOpen(false); setEditingProvider(null); form.reset(); }}>
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Enregistrement...' : editingProvider ? 'Mettre à jour' : 'Créer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer le prestataire</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer "{deletingProvider?.name}" ? Cette action est irréversible.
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
