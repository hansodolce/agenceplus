import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { buildingsApi, chargesApi } from '@/services/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { cn, formatCurrency, formatDate } from '@/lib/utils';
import type { Building, Floor, Unit, Charge } from '@/types';
import {
  ArrowLeft,
  Building2,
  Layers,
  DoorOpen,
  User,
  MapPin,
  Calendar,
  Hash,
  Home,
  Percent,
  TrendingUp,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  GripVertical,
} from 'lucide-react';

const floorSchema = z.object({
  name: z.string().min(1, 'Le nom est requis'),
  number: z.coerce.number().int().min(0, 'Le numéro doit être un entier positif'),
});

type FloorFormData = z.infer<typeof floorSchema>;

const unitSchema = z.object({
  name: z.string().min(1, 'Le nom est requis'),
  type: z.string().min(1, 'Le type est requis'),
  floorId: z.string().optional(),
  size: z.coerce.number().positive().optional(),
  bedrooms: z.coerce.number().int().min(0).optional(),
  livingRooms: z.coerce.number().int().min(0).optional(),
  bathrooms: z.coerce.number().int().min(0).optional(),
  hasBalcony: z.boolean().optional(),
  hasParking: z.boolean().optional(),
  rentAmount: z.coerce.number().positive().optional(),
  charges: z
    .array(
      z.object({
        name: z.string().min(1, 'Le nom est requis'),
        type: z.string().min(1, 'Le type est requis'),
        amount: z.coerce.number().min(0, 'Le montant doit être positif'),
      }),
    )
    .optional(),
  status: z.string().optional(),
});

type UnitFormData = z.infer<typeof unitSchema>;

const UNIT_TYPES = [
  { value: 'APARTMENT', label: 'Appartement' },
  { value: 'STUDIO', label: 'Studio' },
  { value: 'OFFICE', label: 'Bureau' },
  { value: 'SHOP', label: 'Magasin' },
  { value: 'WAREHOUSE', label: 'Entrepôt' },
];

const CHARGE_TYPES = [
  { value: 'WATER', label: 'Eau' },
  { value: 'ELECTRICITY', label: 'Électricité' },
  { value: 'GAS', label: 'Gaz' },
  { value: 'TRASH', label: 'Ordures' },
  { value: 'SECURITY', label: 'Sécurité' },
  { value: 'MAINTENANCE', label: 'Entretien' },
  { value: 'PARKING', label: 'Parking' },
  { value: 'OTHER', label: 'Autre' },
];

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  ACTIVE: { label: 'Actif', variant: 'default' },
  INACTIVE: { label: 'Inactif', variant: 'secondary' },
  OCCUPIED: { label: 'Occupé', variant: 'default' },
  AVAILABLE: { label: 'Disponible', variant: 'secondary' },
  VACANT: { label: 'Vacant', variant: 'outline' },
  MAINTENANCE: { label: 'En maintenance', variant: 'destructive' },
};

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Skeleton className="h-48 col-span-2" />
        <Skeleton className="h-48" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

function EmptyState({ icon: Icon, title, description }: { icon: React.ElementType; title: string; description: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <Icon className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">{title}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

export function BuildingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [floorDialogOpen, setFloorDialogOpen] = useState(false);
  const [editingFloor, setEditingFloor] = useState<Floor | null>(null);
  const [deleteFloorDialogOpen, setDeleteFloorDialogOpen] = useState(false);
  const [deletingFloor, setDeletingFloor] = useState<Floor | null>(null);

  const [unitDialogOpen, setUnitDialogOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [deleteUnitDialogOpen, setDeleteUnitDialogOpen] = useState(false);
  const [deletingUnit, setDeletingUnit] = useState<Unit | null>(null);
  const [unitFloorFilter, setUnitFloorFilter] = useState<string>('ALL');
  const [unitCharges, setUnitCharges] = useState<Charge[]>([]);

  const { data: chargeTemplates } = useQuery({
    queryKey: ['charge-templates-building'],
    queryFn: () => chargesApi.list(),
    select: (res) => {
      const raw: any[] = (res.data as any)?.data ?? [];
      return raw.map((t: any) => ({
        name: t.label || t.name || '',
        type: t.type || 'OTHER',
        amount: t.defaultAmount ?? t.amount ?? 0,
      }));
    },
    enabled: unitDialogOpen,
  });

  const handleLoadCharges = () => {
    if (chargeTemplates && chargeTemplates.length > 0) {
      setUnitCharges(chargeTemplates);
      toast.success('Charges chargées depuis les templates');
    } else {
      toast.error('Aucun template de charge disponible');
    }
  };

  const floorForm = useForm<FloorFormData>({
    resolver: zodResolver(floorSchema),
    defaultValues: { name: '', number: 0 },
  });

  const unitForm = useForm<UnitFormData>({
    resolver: zodResolver(unitSchema),
    defaultValues: {
      name: '',
      type: '',
      floorId: '',
      size: undefined,
      bedrooms: undefined,
      livingRooms: undefined,
      bathrooms: undefined,
      hasBalcony: false,
      hasParking: false,
      rentAmount: undefined,
      charges: [],
      status: 'AVAILABLE',
    },
  });

  const {
    data: building,
    isLoading: buildingLoading,
    isError: buildingError,
    refetch: refetchBuilding,
  } = useQuery({
    queryKey: ['building', id],
    queryFn: () => buildingsApi.getById(id!),
    select: (res) => res.data.data as Building,
    enabled: !!id,
  });

  const { data: stats } = useQuery({
    queryKey: ['building-stats', id],
    queryFn: () => buildingsApi.getStats(id!),
    select: (res) => res.data.data as {
      totalUnits: number;
      occupiedUnits: number;
      availableUnits: number;
      occupancyRate: number;
      totalRevenue: number;
    },
    enabled: !!id,
  });

  const { data: floorsData } = useQuery({
    queryKey: ['building-floors', id],
    queryFn: () => buildingsApi.getById(id!),
    select: (res) => res.data.data.floors as Floor[],
    enabled: !!id,
  });

  const floors = floorsData ?? [];

  const { data: unitsData } = useQuery({
    queryKey: ['building-units', id, unitFloorFilter],
    queryFn: () =>
      buildingsApi.getUnits({
        buildingId: id!,
        ...(unitFloorFilter !== 'ALL' ? { floorId: unitFloorFilter } : {}),
      }),
    select: (res) => res.data.data as Unit[],
    enabled: !!id,
  });

  const units = unitsData ?? [];

  const createFloorMutation = useMutation({
    mutationFn: (data: FloorFormData) =>
      buildingsApi.createFloor(id!, data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['building-floors', id] });
      queryClient.invalidateQueries({ queryKey: ['building', id] });
      toast.success('Étage créé avec succès');
      setFloorDialogOpen(false);
      floorForm.reset();
    },
    onError: () => toast.error("Erreur lors de la création de l'étage"),
  });

  const updateFloorMutation = useMutation({
    mutationFn: ({ floorId, data }: { floorId: string; data: FloorFormData }) =>
      buildingsApi.updateFloor(floorId, data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['building-floors', id] });
      toast.success('Étage mis à jour avec succès');
      setFloorDialogOpen(false);
      setEditingFloor(null);
      floorForm.reset();
    },
    onError: () => toast.error("Erreur lors de la mise à jour de l'étage"),
  });

  const deleteFloorMutation = useMutation({
    mutationFn: (floorId: string) => buildingsApi.deleteFloor(floorId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['building-floors', id] });
      queryClient.invalidateQueries({ queryKey: ['building', id] });
      toast.success('Étage supprimé avec succès');
      setDeleteFloorDialogOpen(false);
      setDeletingFloor(null);
    },
    onError: () => toast.error("Erreur lors de la suppression de l'étage"),
  });

  const createUnitMutation = useMutation({
    mutationFn: (data: UnitFormData) =>
      buildingsApi.createUnit(id!, { ...data, charges: unitCharges } as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['building-units', id] });
      queryClient.invalidateQueries({ queryKey: ['building-stats', id] });
      queryClient.invalidateQueries({ queryKey: ['building', id] });
      toast.success('Unité créée avec succès');
      setUnitDialogOpen(false);
      unitForm.reset();
      setUnitCharges([]);
    },
    onError: () => toast.error("Erreur lors de la création de l'unité"),
  });

  const updateUnitMutation = useMutation({
    mutationFn: ({ unitId, data }: { unitId: string; data: UnitFormData }) =>
      buildingsApi.updateUnit(unitId, { ...data, charges: unitCharges } as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['building-units', id] });
      queryClient.invalidateQueries({ queryKey: ['building-stats', id] });
      toast.success('Unité mise à jour avec succès');
      setUnitDialogOpen(false);
      setEditingUnit(null);
      unitForm.reset();
      setUnitCharges([]);
    },
    onError: () => toast.error("Erreur lors de la mise à jour de l'unité"),
  });

  const deleteUnitMutation = useMutation({
    mutationFn: (unitId: string) => buildingsApi.deleteUnit(unitId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['building-units', id] });
      queryClient.invalidateQueries({ queryKey: ['building-stats', id] });
      queryClient.invalidateQueries({ queryKey: ['building', id] });
      toast.success('Unité supprimée avec succès');
      setDeleteUnitDialogOpen(false);
      setDeletingUnit(null);
    },
    onError: () => toast.error("Erreur lors de la suppression de l'unité"),
  });

  const handleCreateFloor = () => {
    setEditingFloor(null);
    floorForm.reset({ name: '', number: 0 });
    setFloorDialogOpen(true);
  };

  const handleEditFloor = (floor: Floor) => {
    setEditingFloor(floor);
    floorForm.reset({ name: floor.name, number: floor.number });
    setFloorDialogOpen(true);
  };

  const handleDeleteFloor = (floor: Floor) => {
    setDeletingFloor(floor);
    setDeleteFloorDialogOpen(true);
  };

  const handleCreateUnit = () => {
    setEditingUnit(null);
    unitForm.reset({
      name: '',
      type: '',
      floorId: '',
      size: undefined,
      bedrooms: undefined,
      livingRooms: undefined,
      bathrooms: undefined,
      hasBalcony: false,
      hasParking: false,
      rentAmount: undefined,
      charges: [],
      status: 'AVAILABLE',
    });
    setUnitCharges([]);
    setUnitDialogOpen(true);
  };

  const handleEditUnit = (unit: Unit) => {
    setEditingUnit(unit);
    unitForm.reset({
      name: unit.name,
      type: unit.type,
      floorId: unit.floorId ?? '',
      size: unit.size,
      bedrooms: unit.bedrooms,
      livingRooms: undefined,
      bathrooms: unit.bathrooms,
      hasBalcony: unit.hasBalcony,
      hasParking: unit.hasParking,
      rentAmount: unit.rentAmount,
      charges: unit.charges ?? [],
      status: unit.status,
    });
    setUnitCharges(unit.charges ?? []);
    setUnitDialogOpen(true);
  };

  const handleDeleteUnit = (unit: Unit) => {
    setDeletingUnit(unit);
    setDeleteUnitDialogOpen(true);
  };

  const onFloorSubmit = (data: FloorFormData) => {
    if (editingFloor) {
      updateFloorMutation.mutate({ floorId: editingFloor.id, data });
    } else {
      createFloorMutation.mutate(data);
    }
  };

  const onUnitSubmit = (data: UnitFormData) => {
    const payload = { ...data, charges: unitCharges };
    if (editingUnit) {
      updateUnitMutation.mutate({ unitId: editingUnit.id, data: payload });
    } else {
      createUnitMutation.mutate(payload);
    }
  };

  const addCharge = () => {
    setUnitCharges([...unitCharges, { name: '', type: 'OTHER', amount: 0 }]);
  };

  const removeCharge = (index: number) => {
    setUnitCharges(unitCharges.filter((_, i) => i !== index));
  };

  const updateCharge = (index: number, field: keyof Charge, value: string | number) => {
    const updated = [...unitCharges];
    updated[index] = { ...updated[index], [field]: value };
    setUnitCharges(updated);
  };

  if (buildingLoading) return <DetailSkeleton />;

  if (buildingError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Détail de l'immeuble" />
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm text-destructive">
              Une erreur est survenue lors du chargement des données.
            </p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => refetchBuilding()}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Réessayer
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!building) return null;

  const floorCount = building._count?.floors ?? building.totalFloors ?? 0;
  const unitCount = building._count?.units ?? building.totalUnits ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={building.name}
        description={`${building.city ?? building.address}`}
      >
        <Button variant="outline" onClick={() => navigate('/buildings')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Retour
        </Button>
      </PageHeader>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total unités</CardTitle>
            <DoorOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{stats?.totalUnits ?? unitCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Occupées</CardTitle>
            <Home className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">{stats?.occupiedUnits ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Disponibles</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-blue-600">{stats?.availableUnits ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Taux d'occupation</CardTitle>
            <Percent className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {stats?.occupancyRate != null
                ? `${Math.round(stats.occupancyRate)}%`
                : 'N/A'}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Informations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground">Adresse</Label>
                <p className="text-sm font-medium flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {building.address}
                </p>
              </div>
              {building.city && (
                <div>
                  <Label className="text-xs text-muted-foreground">Ville</Label>
                  <p className="text-sm font-medium">{building.city}</p>
                </div>
              )}
              <div>
                <Label className="text-xs text-muted-foreground">Nombre d'étages</Label>
                <p className="text-sm font-medium flex items-center gap-1">
                  <Layers className="h-3 w-3" />
                  {floorCount}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Nombre d'unités</Label>
                <p className="text-sm font-medium flex items-center gap-1">
                  <DoorOpen className="h-3 w-3" />
                  {unitCount}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Statut</Label>
                <div className="mt-1">
                  <Badge
                    variant={
                      statusConfig[building.status]?.variant ?? 'outline'
                    }
                  >
                    {statusConfig[building.status]?.label ?? building.status}
                  </Badge>
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Date de création</Label>
                <p className="text-sm font-medium flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {formatDate(building.createdAt)}
                </p>
              </div>
            </div>
            {building.description && (
              <div>
                <Label className="text-xs text-muted-foreground">Description</Label>
                <p className="text-sm">{building.description}</p>
              </div>
            )}
            {stats && (
              <div className="pt-2 border-t">
                <Label className="text-xs text-muted-foreground">Revenus estimés</Label>
                <p className="text-lg font-bold text-green-600 flex items-center gap-1">
                  <TrendingUp className="h-4 w-4" />
                  {formatCurrency(stats.totalRevenue ?? 0)}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {building.owner && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Propriétaire
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label className="text-xs text-muted-foreground">Nom</Label>
                <p className="text-sm font-medium">
                  {building.owner.firstName} {building.owner.lastName}
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <Tabs defaultValue="floors" className="w-full">
        <TabsList>
          <TabsTrigger value="floors" className="flex items-center gap-2">
            <Layers className="h-4 w-4" />
            Étages
          </TabsTrigger>
          <TabsTrigger value="units" className="flex items-center gap-2">
            <DoorOpen className="h-4 w-4" />
            Unités
          </TabsTrigger>
        </TabsList>

        <TabsContent value="floors" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{floors.length} étage(s)</p>
            <Button size="sm" onClick={handleCreateFloor}>
              <Plus className="mr-2 h-4 w-4" />
              Ajouter un étage
            </Button>
          </div>

          {floors.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="Aucun étage"
              description="Ajoutez des étages à cet immeuble."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {floors.map((floor) => (
                <Card key={floor.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                          <Hash className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{floor.name}</p>
                          <p className="text-xs text-muted-foreground">
                             Niveau {floor.number} · {floor.totalUnits} unité(s)
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleEditFloor(floor)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleDeleteFloor(floor)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="units" className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <p className="text-sm text-muted-foreground">{units.length} unité(s)</p>
              <Select value={unitFloorFilter} onValueChange={setUnitFloorFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filtrer par étage" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tous les étages</SelectItem>
                  {floors.map((floor) => (
                    <SelectItem key={floor.id} value={floor.id}>
                      {floor.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button size="sm" onClick={handleCreateUnit}>
              <Plus className="mr-2 h-4 w-4" />
              Ajouter une unité
            </Button>
          </div>

          {units.length === 0 ? (
            <EmptyState
              icon={DoorOpen}
              title="Aucune unité"
              description="Ajoutez des unités à cet immeuble."
            />
          ) : (
            <div className="rounded-md border">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Nom</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Type</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Étage</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Surface</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Loyer</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase">Statut</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {units.map((unit) => (
                    <tr key={unit.id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="px-4 py-3 text-sm font-medium">{unit.name}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {unit.type === 'APARTMENT'
                          ? 'Appartement'
                          : unit.type === 'STUDIO'
                            ? 'Studio'
                            : unit.type === 'OFFICE'
                              ? 'Bureau'
                              : unit.type === 'SHOP'
                                ? 'Magasin'
                                : unit.type === 'WAREHOUSE'
                                  ? 'Entrepôt'
                                  : unit.type}
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {unit.floor?.name ?? '-'}
                      </td>
                      <td className="px-4 py-3 text-sm text-right">
                        {unit.size ? `${unit.size} m²` : '-'}
                      </td>
                      <td className="px-4 py-3 text-sm text-right font-medium">
                        {unit.rentAmount ? formatCurrency(unit.rentAmount) : '-'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge
                          variant={
                            statusConfig[unit.status]?.variant ?? 'outline'
                          }
                          className="text-[10px]"
                        >
                          {statusConfig[unit.status]?.label ?? unit.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleEditUnit(unit)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleDeleteUnit(unit)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Floor Dialog */}
      <Dialog open={floorDialogOpen} onOpenChange={setFloorDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingFloor ? "Modifier l'étage" : 'Ajouter un étage'}
            </DialogTitle>
            <DialogDescription>
              {editingFloor
                ? "Modifiez les informations de l'étage."
                : 'Remplissez les informations pour créer un nouvel étage.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={floorForm.handleSubmit(onFloorSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="floorName">
                Nom <span className="text-destructive">*</span>
              </Label>
              <Input
                id="floorName"
                {...floorForm.register('name')}
                error={!!floorForm.formState.errors.name}
              />
              {floorForm.formState.errors.name && (
                <p className="text-xs text-destructive">{floorForm.formState.errors.name.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="floorNumber">
                Numéro <span className="text-destructive">*</span>
              </Label>
              <Input
                id="floorNumber"
                type="number"
                {...floorForm.register('number')}
                error={!!floorForm.formState.errors.number}
              />
              {floorForm.formState.errors.number && (
                <p className="text-xs text-destructive">{floorForm.formState.errors.number.message}</p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFloorDialogOpen(false);
                  setEditingFloor(null);
                  floorForm.reset();
                }}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                disabled={createFloorMutation.isPending || updateFloorMutation.isPending}
              >
                {editingFloor ? 'Mettre à jour' : 'Créer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Floor Dialog */}
      <AlertDialog open={deleteFloorDialogOpen} onOpenChange={setDeleteFloorDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer l'étage</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer l'étage "{deletingFloor?.name}" ?
              Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingFloor && deleteFloorMutation.mutate(deletingFloor.id)}
              disabled={deleteFloorMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteFloorMutation.isPending ? 'Suppression...' : 'Supprimer'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Unit Dialog */}
      <Dialog open={unitDialogOpen} onOpenChange={setUnitDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingUnit ? "Modifier l'unité" : 'Ajouter une unité'}
            </DialogTitle>
            <DialogDescription>
              {editingUnit
                ? "Modifiez les informations de l'unité."
                : 'Remplissez les informations pour créer une nouvelle unité.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={unitForm.handleSubmit(onUnitSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="unitName">
                  Nom <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="unitName"
                  {...unitForm.register('name')}
                  error={!!unitForm.formState.errors.name}
                />
                {unitForm.formState.errors.name && (
                  <p className="text-xs text-destructive">{unitForm.formState.errors.name.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="unitType">
                  Type <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={unitForm.watch('type')}
                  onValueChange={(v) => unitForm.setValue('type', v)}
                >
                  <SelectTrigger id="unitType">
                    <SelectValue placeholder="Sélectionner un type" />
                  </SelectTrigger>
                  <SelectContent>
                    {UNIT_TYPES.map(({ value, label }) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {unitForm.formState.errors.type && (
                  <p className="text-xs text-destructive">{unitForm.formState.errors.type.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="unitFloor">Étage</Label>
                <Select
                  value={unitForm.watch('floorId') ?? ''}
                  onValueChange={(v) => unitForm.setValue('floorId', v)}
                >
                  <SelectTrigger id="unitFloor">
                    <SelectValue placeholder="Sélectionner un étage" />
                  </SelectTrigger>
                  <SelectContent>
                    {floors.map((floor) => (
                      <SelectItem key={floor.id} value={floor.id}>
                        {floor.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="unitSize">Surface (m²)</Label>
                <Input
                  id="unitSize"
                  type="number"
                  step="0.01"
                  {...unitForm.register('size')}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="unitBedrooms">Chambres</Label>
                <Input
                  id="unitBedrooms"
                  type="number"
                  {...unitForm.register('bedrooms')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="unitLivingRooms">Salons</Label>
                <Input
                  id="unitLivingRooms"
                  type="number"
                  {...unitForm.register('livingRooms')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="unitBathrooms">Salles de bain</Label>
                <Input
                  id="unitBathrooms"
                  type="number"
                  {...unitForm.register('bathrooms')}
                />
              </div>
            </div>

            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Switch
                  id="unitBalcony"
                  checked={unitForm.watch('hasBalcony') ?? false}
                  onCheckedChange={(v) => unitForm.setValue('hasBalcony', v)}
                />
                <Label htmlFor="unitBalcony">Balcon</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="unitParking"
                  checked={unitForm.watch('hasParking') ?? false}
                  onCheckedChange={(v) => unitForm.setValue('hasParking', v)}
                />
                <Label htmlFor="unitParking">Parking</Label>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="unitRent">Montant du loyer</Label>
              <Input
                id="unitRent"
                type="number"
                step="0.01"
                {...unitForm.register('rentAmount')}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Charges</Label>
                <Button type="button" variant="outline" size="sm" onClick={handleLoadCharges}>
                  Charger templates
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={addCharge}>
                  <Plus className="mr-1 h-3 w-3" />
                  Ajouter
                </Button>
              </div>
              {unitCharges.map((charge, idx) => (
                <div key={idx} className="flex items-start gap-2 rounded-lg border p-3">
                  <div className="flex-1 space-y-2">
                    <Input
                      placeholder="Nom de la charge"
                      value={charge.name}
                      onChange={(e) => updateCharge(idx, 'name', e.target.value)}
                    />
                  </div>
                  <div className="w-[140px]">
                    <Select
                      value={charge.type}
                      onValueChange={(v) => updateCharge(idx, 'type', v)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CHARGE_TYPES.map(({ value, label }) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="w-[120px]">
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="Montant"
                      value={charge.amount}
                      onChange={(e) => updateCharge(idx, 'amount', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 shrink-0"
                    onClick={() => removeCharge(idx)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
              {unitCharges.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Total charges : {formatCurrency(unitCharges.reduce((sum, c) => sum + (c.amount || 0), 0))}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="unitStatus">Statut</Label>
              <Select
                value={unitForm.watch('status') ?? 'AVAILABLE'}
                onValueChange={(v) => unitForm.setValue('status', v)}
              >
                <SelectTrigger id="unitStatus">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="AVAILABLE">Disponible</SelectItem>
                  <SelectItem value="OCCUPIED">Occupé</SelectItem>
                  <SelectItem value="MAINTENANCE">En maintenance</SelectItem>
                  <SelectItem value="VACANT">Vacant</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setUnitDialogOpen(false);
                  setEditingUnit(null);
                  unitForm.reset();
                  setUnitCharges([]);
                }}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                disabled={createUnitMutation.isPending || updateUnitMutation.isPending}
              >
                {editingUnit ? 'Mettre à jour' : 'Créer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Unit Dialog */}
      <AlertDialog open={deleteUnitDialogOpen} onOpenChange={setDeleteUnitDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer l'unité</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer l'unité "{deletingUnit?.name}" ?
              Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingUnit && deleteUnitMutation.mutate(deletingUnit.id)}
              disabled={deleteUnitMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteUnitMutation.isPending ? 'Suppression...' : 'Supprimer'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
