import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { chargesApi } from '@/services/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Search, Plus, Trash2, Save, GripVertical } from 'lucide-react';
import type { Charge } from '@/types';

const CHARGE_TYPES = [
  { value: 'CLEANING', label: 'Nettoyage' },
  { value: 'SECURITY', label: 'Sécurité' },
  { value: 'GUARDING', label: 'Gardiennage' },
  { value: 'WATER', label: 'Eau' },
  { value: 'INTERNET', label: 'Internet' },
  { value: 'ELEVATOR', label: 'Ascenseur' },
  { value: 'GARBAGE', label: 'Ordures ménagères' },
  { value: 'GREEN_SPACE', label: 'Espaces verts' },
  { value: 'OTHER', label: 'Autre' },
] as const;

const DEFAULT_CHARGES: Charge[] = [
  { name: 'Nettoyage', type: 'CLEANING', amount: 15, isActive: true },
  { name: 'Gardiennage', type: 'GUARDING', amount: 20, isActive: true },
  { name: 'Sécurité', type: 'SECURITY', amount: 25, isActive: true },
  { name: 'Eau', type: 'WATER', amount: 10, isActive: true },
  { name: 'Internet', type: 'INTERNET', amount: 15, isActive: true },
  { name: 'Ascenseur', type: 'ELEVATOR', amount: 12, isActive: true },
  { name: 'Ordures ménagères', type: 'GARBAGE', amount: 8, isActive: true },
  { name: 'Espaces verts', type: 'GREEN_SPACE', amount: 10, isActive: true },
];

const typeLabels: Record<string, string> = {
  CLEANING: 'Nettoyage',
  SECURITY: 'Sécurité',
  GUARDING: 'Gardiennage',
  WATER: 'Eau',
  INTERNET: 'Internet',
  ELEVATOR: 'Ascenseur',
  GARBAGE: 'Ordures ménagères',
  GREEN_SPACE: 'Espaces verts',
  OTHER: 'Autre',
};

interface ChargeRowProps {
  charge: Charge;
  index: number;
  onChange: (index: number, field: keyof Charge, value: string | number | boolean) => void;
  onDelete: (index: number) => void;
}

function ChargeRow({ charge, index, onChange, onDelete }: ChargeRowProps) {
  return (
    <div className="flex items-center gap-3 p-3 border rounded-lg bg-card">
      <GripVertical className="h-5 w-5 text-muted-foreground shrink-0 cursor-grab" />
      <div className="flex-1 min-w-0">
        <Input
          value={charge.name}
          onChange={(e) => onChange(index, 'name', e.target.value)}
          placeholder="Nom de la charge"
          className="h-9"
        />
      </div>
      <div className="w-[180px]">
        <Select
          value={charge.type}
          onValueChange={(v) => onChange(index, 'type', v)}
        >
          <SelectTrigger className="h-9">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            {CHARGE_TYPES.map((t) => (
              <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="w-[120px]">
        <Input
          type="number"
          min="0"
          step="1"
          value={charge.amount}
          onChange={(e) => onChange(index, 'amount', Number(e.target.value))}
          placeholder="Montant"
          className="h-9 text-right"
        />
      </div>
      <div className="flex items-center gap-2 w-[80px] justify-center">
        <Switch
          checked={charge.isActive !== false}
          onCheckedChange={(v) => onChange(index, 'isActive', v)}
        />
      </div>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive shrink-0">
            <Trash2 className="h-4 w-4" />
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer la charge</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer la charge "{charge.name}" ? Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => onDelete(index)} className="bg-destructive text-destructive-foreground">
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <p className="text-sm text-muted-foreground">Aucune charge définie.</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={onAdd}>
          <Plus className="mr-2 h-4 w-4" />
          Ajouter une charge
        </Button>
      </CardContent>
    </Card>
  );
}

export function ChargesPage() {
  const queryClient = useQueryClient();
  const [charges, setCharges] = useState<Charge[]>([]);
  const [search, setSearch] = useState('');
  const [initialized, setInitialized] = useState(false);

  const { data: response, isLoading } = useQuery({
    queryKey: ['charges'],
    queryFn: () => chargesApi.list(),
    enabled: !initialized,
  });

  useEffect(() => {
    if (response && !initialized) {
      const body = response.data as any;
      const raw: any[] = body?.data ?? [];
      if (Array.isArray(raw) && raw.length > 0) {
        const mapped: Charge[] = raw.map((t: any) => ({
          name: t.label || t.name || '',
          type: t.type || 'OTHER',
          amount: t.defaultAmount ?? t.amount ?? 0,
          isActive: t.isActive !== false,
        }));
        setCharges(mapped);
      } else {
        setCharges(DEFAULT_CHARGES.map((c) => ({ ...c })));
      }
      setInitialized(true);
    }
  }, [response, initialized]);

  const saveMutation = useMutation({
    mutationFn: (data: Charge[]) => chargesApi.updateAll(data as unknown as Record<string, unknown>[]),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['charges'] });
      toast.success('Charges enregistrées avec succès');
    },
    onError: () => {
      toast.error("Erreur lors de l'enregistrement des charges");
    },
  });

  const handleChange = (index: number, field: keyof Charge, value: string | number | boolean) => {
    setCharges((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleAdd = () => {
    setCharges((prev) => [
      ...prev,
      { name: '', type: 'OTHER', amount: 0, isActive: true },
    ]);
  };

  const handleDelete = (index: number) => {
    setCharges((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    const valid = charges.filter((c) => c.name.trim().length > 0);
    if (valid.length === 0) {
      toast.error('Ajoutez au moins une charge avec un nom valide');
      return;
    }
    saveMutation.mutate(valid);
  };

  const filtered = useMemo(() => {
    if (!search.trim()) return charges;
    const q = search.toLowerCase();
    return charges.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (typeLabels[c.type] || c.type).toLowerCase().includes(q)
    );
  }, [charges, search]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Charges" description="Gérez les types de charges applicables aux biens et lots" />
        <div className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Charges" description="Gérez les types de charges applicables aux biens et lots">
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleAdd}>
            <Plus className="mr-2 h-4 w-4" />
            Ajouter une charge
          </Button>
          <Button onClick={handleSave} disabled={saveMutation.isPending}>
            <Save className="mr-2 h-4 w-4" />
            {saveMutation.isPending ? 'Enregistrement...' : 'Enregistrer'}
          </Button>
        </div>
      </PageHeader>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">
              Types de charges
              <Badge variant="secondary" className="ml-2">{charges.length}</Badge>
            </CardTitle>
          </div>
          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Rechercher une charge..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-9"
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="hidden md:flex items-center gap-3 px-3 pb-2 text-xs font-medium text-muted-foreground">
            <div className="w-5" />
            <div className="flex-1">Nom</div>
            <div className="w-[180px]">Type</div>
            <div className="w-[120px] text-right">Montant par défaut</div>
            <div className="w-[80px] text-center">Actif</div>
            <div className="w-9" />
          </div>

          <div className="space-y-2">
            {filtered.length === 0 ? (
              <EmptyState onAdd={handleAdd} />
            ) : (
              filtered.map((charge, idx) => {
                const realIndex = charges.indexOf(charge);
                return (
                  <ChargeRow
                    key={`${charge.name}-${idx}`}
                    charge={charge}
                    index={realIndex}
                    onChange={handleChange}
                    onDelete={handleDelete}
                  />
                );
              })
            )}
          </div>

          {charges.length > 0 && (
            <div className="mt-4 pt-4 border-t flex items-center justify-between text-sm text-muted-foreground">
              <span>{charges.length} charge(s) définie(s)</span>
              <span className="font-medium">
                Total: {charges.reduce((s, c) => s + (c.isActive !== false ? c.amount : 0), 0).toLocaleString()} FCFA/mois
              </span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
