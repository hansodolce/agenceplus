import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { agenciesApi } from '@/services/api';
import { DataTable } from '@/components/ui/data-table';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import {
  Plus,
  Search,
  Pencil,
  RefreshCw,
  Building2,
  Users,
  Home,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';

interface Agency {
  id: string;
  name: string;
  slug: string;
  email: string;
  phone?: string;
  logo?: string;
  isActive: boolean;
  _count?: { users: number; properties: number };
  createdAt: string;
}

interface GlobalStats {
  totalAgencies: number;
  totalUsers: number;
  totalProperties: number;
  totalRevenue: number;
}

const agencySchema = z.object({
  name: z.string().min(1, 'Le nom est requis'),
  email: z.string().email('Email invalide').min(1, "L'email est requis"),
  phone: z.string().min(1, 'Le téléphone est requis'),
  password: z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères'),
});

type AgencyFormData = z.infer<typeof agencySchema>;

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <Building2 className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">Aucune agence</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Aucune agence enregistrée.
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

export function AgenciesPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAgency, setEditingAgency] = useState<Agency | null>(null);

  const form = useForm<AgencyFormData>({
    resolver: zodResolver(agencySchema),
    defaultValues: { name: '', email: '', phone: '', password: '' },
  });

  const { data: agencies, isLoading, isError, refetch } = useQuery({
    queryKey: ['agencies', search],
    queryFn: () =>
      agenciesApi.list({ ...(search ? { search } : {}) }),
    select: (res) => res.data.data as Agency[],
  });

  const { data: globalStats } = useQuery({
    queryKey: ['agencies-global-stats'],
    queryFn: () => agenciesApi.getGlobalStats(),
    select: (res) => res.data.data as GlobalStats,
  });

  const createMutation = useMutation({
    mutationFn: (data: AgencyFormData) => agenciesApi.create(data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agencies'] });
      toast.success('Agence créée avec succès');
      setDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast.error("Erreur lors de la création de l'agence");
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (id: string) => agenciesApi.toggleActive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agencies'] });
      toast.success('Statut mis à jour avec succès');
    },
    onError: () => {
      toast.error("Erreur lors de la mise à jour du statut");
    },
  });

  const handleCreate = () => {
    setEditingAgency(null);
    form.reset({ name: '', email: '', phone: '', password: '' });
    setDialogOpen(true);
  };

  const handleToggleActive = (agency: Agency) => {
    toggleActiveMutation.mutate(agency.id);
  };

  const onSubmit = (data: AgencyFormData) => {
    createMutation.mutate(data);
  };

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const columns: ColumnDef<Agency>[] = [
    {
      accessorKey: 'name',
      header: 'Nom',
      enableSorting: true,
      cell: ({ row }) => (
        <button
          onClick={() => navigate(`/agencies/${row.original.id}`)}
          className="font-medium text-primary hover:underline text-left cursor-pointer"
        >
          {row.original.name}
        </button>
      ),
    },
    {
      accessorKey: 'slug',
      header: 'Slug',
      cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.slug}</span>,
    },
    {
      accessorKey: 'email',
      header: 'Email',
      cell: ({ row }) => <span className="text-sm">{row.original.email}</span>,
    },
    {
      accessorKey: 'phone',
      header: 'Téléphone',
      cell: ({ row }) => <span className="text-sm">{row.original.phone ?? '—'}</span>,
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
      id: 'users',
      header: 'Utilisateurs',
      cell: ({ row }) => row.original._count?.users ?? 0,
    },
    {
      id: 'properties',
      header: 'Biens',
      cell: ({ row }) => row.original._count?.properties ?? 0,
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleToggleActive(row.original)}
            title={row.original.isActive ? 'Désactiver' : 'Activer'}
          >
            {row.original.isActive ? (
              <ToggleRight className="h-4 w-4 text-green-600" />
            ) : (
              <ToggleLeft className="h-4 w-4 text-muted-foreground" />
            )}
          </Button>
        </div>
      ),
    },
  ];

  const isSubmitting = createMutation.isPending;

  return (
    <div className="space-y-6">
      <PageHeader title="Agences" description="Super admin - Gestion des agences">
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nouvelle agence
        </Button>
      </PageHeader>

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              Agences
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{globalStats?.totalAgencies ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Users className="h-4 w-4" />
              Utilisateurs
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{globalStats?.totalUsers ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Home className="h-4 w-4" />
              Biens
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{globalStats?.totalProperties ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Revenus</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(globalStats?.totalRevenue ?? 0)}</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Rechercher par nom ou email..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {isError ? (
        <ErrorState message="Une erreur est survenue lors du chargement des agences." onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : agencies && agencies.length === 0 ? (
        <EmptyState />
      ) : (
        <DataTable columns={columns} data={agencies ?? []} onSearch={handleSearchChange} searchPlaceholder="Rechercher par nom ou email..." />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Nouvelle agence</DialogTitle>
            <DialogDescription>
              Créez une nouvelle agence.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nom <span className="text-destructive">*</span></Label>
              <Input id="name" {...form.register('name')} error={!!form.formState.errors.name} />
              {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email <span className="text-destructive">*</span></Label>
              <Input id="email" type="email" {...form.register('email')} error={!!form.formState.errors.email} />
              {form.formState.errors.email && <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Téléphone <span className="text-destructive">*</span></Label>
              <Input id="phone" {...form.register('phone')} error={!!form.formState.errors.phone} />
              {form.formState.errors.phone && <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Mot de passe <span className="text-destructive">*</span></Label>
              <Input id="password" type="password" {...form.register('password')} error={!!form.formState.errors.password} />
              {form.formState.errors.password && <p className="text-xs text-destructive">{form.formState.errors.password.message}</p>}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setDialogOpen(false); form.reset(); }}>
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Création...' : 'Créer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
