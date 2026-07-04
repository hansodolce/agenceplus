import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { propertiesApi, ownersApi, chargesApi } from '@/services/api';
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
import { Switch } from '@/components/ui/switch';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Property, Owner } from '@/types';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  RefreshCw,
  Building2,
  X,
} from 'lucide-react';

const propertySchema = z.object({
  name: z.string().min(1, 'Le nom est requis'),
  type: z.enum(['APARTMENT', 'STUDIO', 'VILLA', 'HOUSE', 'LAND', 'OFFICE', 'SHOP', 'WAREHOUSE', 'COMMERCIAL']),
  description: z.string().optional(),
  address: z.string().min(1, "L'adresse est requise"),
  city: z.string().optional(),
  size: z.coerce.number().min(0).optional(),
  rentAmount: z.coerce.number().min(1, 'Le montant doit être supérieur à 0'),
  chargesAmount: z.coerce.number().min(0).default(0),
  ownerId: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'VACANT', 'OCCUPIED']).default('ACTIVE'),
  features: z.record(z.unknown()).optional(),
  charges: z.array(z.object({
    name: z.string().min(1, 'Le nom est requis'),
    type: z.string().min(1, 'Le type est requis'),
    amount: z.coerce.number().min(0, 'Le montant doit être positif'),
  })).optional(),
});

type PropertyFormData = z.infer<typeof propertySchema>;

const typeConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  APARTMENT: { label: 'Appartement', variant: 'default' },
  STUDIO: { label: 'Studio', variant: 'secondary' },
  VILLA: { label: 'Villa', variant: 'default' },
  HOUSE: { label: 'Maison', variant: 'secondary' },
  LAND: { label: 'Terrain', variant: 'outline' },
  OFFICE: { label: 'Bureau', variant: 'default' },
  SHOP: { label: 'Commerce', variant: 'secondary' },
  WAREHOUSE: { label: 'Entrepôt', variant: 'outline' },
  COMMERCIAL: { label: 'Commercial', variant: 'outline' },
};

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  ACTIVE: { label: 'Actif', variant: 'default' },
  INACTIVE: { label: 'Inactif', variant: 'secondary' },
  VACANT: { label: 'Vacant', variant: 'outline' },
  OCCUPIED: { label: 'Occupé', variant: 'default' },
};

const TYPE_OPTIONS = [
  { value: 'ALL', label: 'Tous les types' },
  { value: 'APARTMENT', label: 'Appartement' },
  { value: 'STUDIO', label: 'Studio' },
  { value: 'VILLA', label: 'Villa' },
  { value: 'HOUSE', label: 'Maison' },
  { value: 'LAND', label: 'Terrain' },
  { value: 'OFFICE', label: 'Bureau' },
  { value: 'SHOP', label: 'Commerce' },
  { value: 'WAREHOUSE', label: 'Entrepôt' },
  { value: 'COMMERCIAL', label: 'Commercial' },
];

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'Tous les statuts' },
  { value: 'ACTIVE', label: 'Actif' },
  { value: 'INACTIVE', label: 'Inactif' },
  { value: 'VACANT', label: 'Vacant' },
  { value: 'OCCUPIED', label: 'Occupé' },
];

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <Building2 className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">Aucun bien</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Commencez par ajouter votre premier bien immobilier.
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

export function PropertiesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingProperty, setDeletingProperty] = useState<Property | null>(null);
  const [ownerDialogOpen, setOwnerDialogOpen] = useState(false);
  const [newOwner, setNewOwner] = useState({ firstName: '', lastName: '', phone: '', email: '' });

  const form = useForm<PropertyFormData>({
    resolver: zodResolver(propertySchema),
    defaultValues: {
      name: '',
      type: 'APARTMENT',
      description: '',
      address: '',
      city: '',
      size: undefined,
      rentAmount: 0,
      chargesAmount: 0,
      ownerId: '',
      status: 'ACTIVE',
      features: {},
      charges: [],
    },
  });

  const watchedType = form.watch('type');
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'charges',
  });

  const { data: properties, isLoading, isError, refetch } = useQuery({
    queryKey: ['properties', search, typeFilter, statusFilter],
    queryFn: () =>
      propertiesApi.list({
        ...(search ? { search } : {}),
        ...(typeFilter !== 'ALL' ? { type: typeFilter } : {}),
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      }),
    select: (res) => res.data.data as Property[],
  });

  const { data: ownersData } = useQuery({
    queryKey: ['owners-for-select'],
    queryFn: () => ownersApi.list({ limit: '100' }),
    select: (res) => res.data.data as Owner[],
  });

  const owners = ownersData ?? [];

  const { data: chargeTemplates } = useQuery({
    queryKey: ['charge-templates-property'],
    queryFn: () => chargesApi.list(),
    select: (res) => {
      const body = res.data as any;
      const raw: any[] = body?.data ?? [];
      return raw.map((t: any) => ({
        name: t.label || t.name || '',
        type: t.type || 'OTHER',
        amount: t.defaultAmount ?? t.amount ?? 0,
      }));
    },
    enabled: dialogOpen,
  });

  const handleLoadCharges = () => {
    if (chargeTemplates && chargeTemplates.length > 0) {
      form.setValue('charges', chargeTemplates);
      toast.success('Charges chargées depuis les templates');
    } else {
      toast.error('Aucun template de charge disponible');
    }
  };

  const createMutation = useMutation({
    mutationFn: (data: PropertyFormData) => propertiesApi.create(data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      toast.success('Bien créé avec succès');
      setDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors de la création du bien');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: PropertyFormData }) =>
      propertiesApi.update(id, data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      toast.success('Bien mis à jour avec succès');
      setDialogOpen(false);
      setEditingProperty(null);
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors de la mise à jour du bien');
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
    mutationFn: (id: string) => propertiesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      toast.success('Bien supprimé avec succès');
      setDeleteDialogOpen(false);
      setDeletingProperty(null);
    },
    onError: () => {
      toast.error('Erreur lors de la suppression du bien');
    },
  });

  const handleCreate = () => {
    setEditingProperty(null);
    form.reset({
      name: '',
      type: 'APARTMENT',
      description: '',
      address: '',
      city: '',
      size: undefined,
      rentAmount: 0,
      chargesAmount: 0,
      ownerId: '',
      status: 'ACTIVE',
      features: {},
      charges: [],
    });
    setDialogOpen(true);
  };

  const handleEdit = (property: Property) => {
    setEditingProperty(property);
    form.reset({
      name: property.name,
      type: property.type as PropertyFormData['type'],
      description: property.description ?? '',
      address: property.address,
      city: property.city ?? '',
      size: property.size ?? undefined,
      rentAmount: property.rentAmount ?? 0,
      chargesAmount: property.chargesAmount ?? 0,
      ownerId: property.owner?.id ?? '',
      status: (property.status as PropertyFormData['status']) ?? 'ACTIVE',
      features: property.features ?? {},
      charges: property.charges?.map((c) => ({ name: c.name, type: c.type, amount: c.amount })) ?? [],
    });
    setDialogOpen(true);
  };

  const handleDelete = (property: Property) => {
    setDeletingProperty(property);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (deletingProperty) {
      deleteMutation.mutate(deletingProperty.id);
    }
  };

  const onSubmit = (data: PropertyFormData) => {
    if (editingProperty) {
      updateMutation.mutate({ id: editingProperty.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const renderRoomFields = () => (
    <div className="grid grid-cols-2 gap-4">
      <div className="space-y-2">
        <Label htmlFor="livingRooms">Salon</Label>
        <Input id="livingRooms" type="number" min="0" {...form.register('features.livingRooms', { valueAsNumber: true })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="bedrooms">Chambres</Label>
        <Input id="bedrooms" type="number" min="0" {...form.register('features.bedrooms', { valueAsNumber: true })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="bathrooms">Salles de bain</Label>
        <Input id="bathrooms" type="number" min="0" {...form.register('features.bathrooms', { valueAsNumber: true })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="toilets">Toilettes</Label>
        <Input id="toilets" type="number" min="0" {...form.register('features.toilets', { valueAsNumber: true })} />
      </div>
    </div>
  );

  const renderDynamicFields = () => {
    switch (watchedType) {
      case 'APARTMENT':
        return (
          <div className="space-y-4">
            {renderRoomFields()}
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <Switch
                  id="balcony"
                  checked={!!form.watch('features.balcony')}
                  onCheckedChange={(v) => form.setValue('features.balcony', v)}
                />
                <Label htmlFor="balcony">Balcon</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="parking"
                  checked={!!form.watch('features.parking')}
                  onCheckedChange={(v) => form.setValue('features.parking', v)}
                />
                <Label htmlFor="parking">Parking</Label>
              </div>
            </div>
          </div>
        );
      case 'STUDIO':
        return (
          <div className="space-y-4">
            {renderRoomFields()}
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <Switch
                  id="balcony"
                  checked={!!form.watch('features.balcony')}
                  onCheckedChange={(v) => form.setValue('features.balcony', v)}
                />
                <Label htmlFor="balcony">Balcon</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="parking"
                  checked={!!form.watch('features.parking')}
                  onCheckedChange={(v) => form.setValue('features.parking', v)}
                />
                <Label htmlFor="parking">Parking</Label>
              </div>
            </div>
          </div>
        );
      case 'VILLA':
        return (
          <div className="space-y-4">
            {renderRoomFields()}
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <Switch
                  id="pool"
                  checked={!!form.watch('features.pool')}
                  onCheckedChange={(v) => form.setValue('features.pool', v)}
                />
                <Label htmlFor="pool">Piscine</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="garage"
                  checked={!!form.watch('features.garage')}
                  onCheckedChange={(v) => form.setValue('features.garage', v)}
                />
                <Label htmlFor="garage">Garage</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="garden"
                  checked={!!form.watch('features.garden')}
                  onCheckedChange={(v) => form.setValue('features.garden', v)}
                />
                <Label htmlFor="garden">Jardin</Label>
              </div>
            </div>
          </div>
        );
      case 'HOUSE':
        return (
          <div className="space-y-4">
            {renderRoomFields()}
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <Switch
                  id="parking"
                  checked={!!form.watch('features.parking')}
                  onCheckedChange={(v) => form.setValue('features.parking', v)}
                />
                <Label htmlFor="parking">Parking</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="garden"
                  checked={!!form.watch('features.garden')}
                  onCheckedChange={(v) => form.setValue('features.garden', v)}
                />
                <Label htmlFor="garden">Jardin</Label>
              </div>
            </div>
          </div>
        );
      case 'LAND':
        return (
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="landSize">Superficie (m²)</Label>
              <Input id="landSize" type="number" min="0" {...form.register('features.landSize', { valueAsNumber: true })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="zone">Zone</Label>
              <Input id="zone" {...form.register('features.zone')} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="title">Titre foncier</Label>
              <Input id="title" {...form.register('features.title')} />
            </div>
          </div>
        );
      case 'OFFICE':
        return (
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="rooms">Pièces</Label>
              <Input id="rooms" type="number" min="0" {...form.register('features.rooms', { valueAsNumber: true })} />
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="meetingRoom"
                checked={!!form.watch('features.meetingRoom')}
                onCheckedChange={(v) => form.setValue('features.meetingRoom', v)}
              />
              <Label htmlFor="meetingRoom">Salle de réunion</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="fiber"
                checked={!!form.watch('features.fiber')}
                onCheckedChange={(v) => form.setValue('features.fiber', v)}
              />
              <Label htmlFor="fiber">Fibre optique</Label>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  const columns: ColumnDef<Property>[] = [
    {
      accessorKey: 'name',
      header: 'Nom',
      enableSorting: true,
      cell: ({ row }) => (
        <span className="font-medium">{row.original.name}</span>
      ),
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
      accessorKey: 'address',
      header: 'Adresse',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground truncate max-w-[200px] block">
          {row.original.address}
        </span>
      ),
    },
    {
      accessorKey: 'rentAmount',
      header: 'Loyer',
      enableSorting: true,
      cell: ({ row }) => formatCurrency(row.original.rentAmount ?? 0),
    },
    {
      id: 'status',
      header: 'Statut',
      cell: ({ row }) => {
        const config = statusConfig[row.original.status] ?? { label: row.original.status, variant: 'outline' as const };
        return <Badge variant={config.variant}>{config.label}</Badge>;
      },
    },
    {
      id: 'owner',
      header: 'Propriétaire',
      cell: ({ row }) =>
        row.original.owner ? (
          <span className="text-sm">{row.original.owner.firstName} {row.original.owner.lastName}</span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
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
      <PageHeader title="Biens immobiliers" description="Gérez vos biens immobiliers">
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nouveau bien
        </Button>
      </PageHeader>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Rechercher par nom ou adresse..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TYPE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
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
      </div>

      {isError ? (
        <ErrorState message="Une erreur est survenue lors du chargement des biens." onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : properties && properties.length === 0 ? (
        <EmptyState />
      ) : (
        <DataTable
          columns={columns}
          data={properties ?? []}
          onSearch={handleSearchChange}
          searchPlaceholder="Rechercher par nom ou adresse..."
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingProperty ? 'Modifier le bien' : 'Nouveau bien'}</DialogTitle>
            <DialogDescription>
              {editingProperty ? 'Modifiez les informations du bien.' : 'Remplissez les informations pour créer un nouveau bien.'}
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
                <Label htmlFor="type">Type <span className="text-destructive">*</span></Label>
                <Select value={form.watch('type')} onValueChange={(v) => form.setValue('type', v as PropertyFormData['type'])}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TYPE_OPTIONS.filter((o) => o.value !== 'ALL').map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Adresse <span className="text-destructive">*</span></Label>
              <Input id="address" {...form.register('address')} error={!!form.formState.errors.address} />
              {form.formState.errors.address && <p className="text-xs text-destructive">{form.formState.errors.address.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="city">Ville</Label>
                <Input id="city" {...form.register('city')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="size">Superficie (m²)</Label>
                <Input id="size" type="number" min="0" {...form.register('size', { valueAsNumber: true })} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="rentAmount">Montant du loyer <span className="text-destructive">*</span></Label>
                <Input id="rentAmount" type="number" min="0" {...form.register('rentAmount', { valueAsNumber: true })} error={!!form.formState.errors.rentAmount} />
                {form.formState.errors.rentAmount && <p className="text-xs text-destructive">{form.formState.errors.rentAmount.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="chargesAmount">Montant des charges</Label>
                <Input id="chargesAmount" type="number" min="0" {...form.register('chargesAmount', { valueAsNumber: true })} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ownerId">Propriétaire</Label>
              <div className="flex gap-2">
                <div className="flex-1">
                  <Select value={form.watch('ownerId') ?? ''} onValueChange={(v) => form.setValue('ownerId', v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner un propriétaire" />
                    </SelectTrigger>
                    <SelectContent>
                      {owners.map((owner) => (
                        <SelectItem key={owner.id} value={owner.id}>
                          {owner.firstName} {owner.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button type="button" variant="outline" size="icon" className="shrink-0" onClick={() => setOwnerDialogOpen(true)} title="Nouveau propriétaire">
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Statut</Label>
              <Select value={form.watch('status')} onValueChange={(v) => form.setValue('status', v as PropertyFormData['status'])}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.filter((o) => o.value !== 'ALL').map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea {...form.register('description')} />
            </div>

            {renderDynamicFields()}

            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Charges</CardTitle>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={handleLoadCharges}>
                      Charger templates
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => append({ name: '', type: '', amount: 0 })}>
                      <Plus className="h-4 w-4 mr-1" /> Ajouter
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {fields.map((field, index) => (
                  <div key={field.id} className="grid grid-cols-[1fr_1fr_120px_auto] gap-2 items-end">
                    <div className="space-y-1">
                      <Label className="text-xs">Nom</Label>
                      <Input {...form.register(`charges.${index}.name`)} placeholder="Nom" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Type</Label>
                      <Select value={form.watch(`charges.${index}.type`)} onValueChange={(v) => form.setValue(`charges.${index}.type`, v)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ELECTRICITY">Électricité</SelectItem>
                          <SelectItem value="WATER">Eau</SelectItem>
                          <SelectItem value="GAS">Gaz</SelectItem>
                          <SelectItem value="MAINTENANCE">Entretien</SelectItem>
                          <SelectItem value="SECURITY">Sécurité</SelectItem>
                          <SelectItem value="OTHER">Autre</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Montant</Label>
                      <Input type="number" min="0" {...form.register(`charges.${index}.amount`, { valueAsNumber: true })} placeholder="0" />
                    </div>
                    <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setDialogOpen(false); setEditingProperty(null); form.reset(); }}>
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Enregistrement...' : editingProperty ? 'Mettre à jour' : 'Créer'}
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
              Créez un propriétaire et associez-le à ce bien.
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
            <AlertDialogTitle>Supprimer le bien</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer "{deletingProperty?.name}" ? Cette action est irréversible.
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
