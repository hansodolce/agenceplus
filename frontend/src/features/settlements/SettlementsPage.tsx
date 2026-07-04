import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { useAuthStore } from '@/stores/authStore';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { settlementsApi, ownersApi } from '@/services/api';
import { DataTable } from '@/components/ui/data-table';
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
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Owner, Agency } from '@/types';
import { SettlementPrint } from '@/components/print/SettlementPrint';
import { SharePdfButton } from '@/components/ui/SharePdfButton';
import {
  Plus,
  Search,
  RefreshCw,
  DollarSign,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Printer,
} from 'lucide-react';

interface Settlement {
  id: string;
  owner: { id: string; firstName: string; lastName: string };
  periodStart: string;
  periodEnd: string;
  totalRents: number;
  totalCommissions: number;
  totalExpenses: number;
  netAmount: number;
  status: string;
  createdAt: string;
}

interface SettlementStats {
  totalPending: number;
  totalPaid: number;
  count: number;
}

const settlementSchema = z.object({
  ownerId: z.string().min(1, 'Le propriétaire est requis'),
  periodStart: z.string().min(1, 'La date de début est requise'),
  periodEnd: z.string().min(1, 'La date de fin est requise'),
  totalRents: z.coerce.number().min(0),
  commissions: z.coerce.number().min(0),
  expenses: z.coerce.number().min(0),
  notes: z.string().optional(),
});

type SettlementFormData = z.infer<typeof settlementSchema>;

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  PENDING: { label: 'En attente', variant: 'outline' },
  PAID: { label: 'Payé', variant: 'default' },
};

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'Tous les statuts' },
  { value: 'PENDING', label: 'En attente' },
  { value: 'PAID', label: 'Payé' },
];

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

export function SettlementsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSettlement, setEditingSettlement] = useState<Settlement | null>(null);
  const [selectedMonths, setSelectedMonths] = useState<Set<string>>(new Set());
  const [printSettlementId, setPrintSettlementId] = useState<string | null>(null);
  const [printReportData, setPrintReportData] = useState<any>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const user = useAuthStore((state) => state.user);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: 'Decompte-Proprietaire',
    onAfterPrint: () => {
      setPrintSettlementId(null);
      setPrintReportData(null);
    },
  });

  useEffect(() => {
    if (printSettlementId) {
      settlementsApi.getReport(printSettlementId).then((res) => {
        setPrintReportData(res.data.data);
      }).catch(() => toast.error('Erreur lors du chargement du décompte'));
    }
  }, [printSettlementId]);

  useEffect(() => {
    if (printReportData) {
      setTimeout(() => handlePrint(), 300);
    }
  }, [printReportData]);

  const form = useForm<SettlementFormData>({
    resolver: zodResolver(settlementSchema),
    defaultValues: {
      ownerId: '',
      periodStart: '',
      periodEnd: '',
      totalRents: 0,
      commissions: 0,
      expenses: 0,
      notes: '',
    },
  });

  const totalRents = form.watch('totalRents');
  const commissions = form.watch('commissions');
  const expenses = form.watch('expenses');
  const netAmount = useMemo(() => (totalRents || 0) - (commissions || 0) - (expenses || 0), [totalRents, commissions, expenses]);

  const { data: settlements, isLoading, isError, refetch } = useQuery({
    queryKey: ['settlements', search, statusFilter],
    queryFn: () =>
      settlementsApi.list({
        ...(search ? { search } : {}),
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      }),
    select: (res) => res.data.data as Settlement[],
  });

  const { data: stats } = useQuery({
    queryKey: ['settlements-stats'],
    queryFn: () => settlementsApi.getStats(),
    select: (res) => {
      const data = res.data.data;
      const pending = data.byStatus.find((s: any) => s.status.toUpperCase() === 'PENDING')?.total || 0;
      const paid = data.byStatus.find((s: any) => s.status.toUpperCase() === 'PAID')?.total || 0;
      return {
        totalPending: pending,
        totalPaid: paid,
        count: data.summary?.totalSettlements || 0
      } as SettlementStats;
    },
  });

  const { data: pendingOwners } = useQuery({
    queryKey: ['settlements-pending-owners'],
    queryFn: () => settlementsApi.getPendingOwners(),
    select: (res) => res.data.data as any[],
  });

  const { data: ownersData } = useQuery({
    queryKey: ['owners-list'],
    queryFn: () => ownersApi.list({ limit: '100' }),
    select: (res) => res.data.data as Owner[],
  });

  const owners = ownersData ?? [];

  const ownerId = form.watch('ownerId');
  const periodStart = form.watch('periodStart');
  const periodEnd = form.watch('periodEnd');

  const { data: availableMonths, isLoading: monthsLoading } = useQuery({
    queryKey: ['available-months', ownerId],
    queryFn: () => settlementsApi.getAvailableMonths(ownerId!),
    select: (res) => res.data.data as { month: number; year: number; totalRents: number; totalCommissions: number; netAmount: number }[],
    enabled: !!ownerId && dialogOpen,
  });

  useEffect(() => {
    if (!dialogOpen) {
      setSelectedMonths(new Set());
    }
  }, [dialogOpen]);

  useEffect(() => {
    if (selectedMonths.size === 0) return;
    const months = Array.from(selectedMonths).map(k => {
      const [y, m] = k.split('-').map(Number);
      return { year: y, month: m };
    });
    const earliest = months.reduce((a, b) => a.year < b.year || (a.year === b.year && a.month < b.month) ? a : b);
    const latest = months.reduce((a, b) => a.year > b.year || (a.year === b.year && a.month > b.month) ? a : b);
    const startDate = new Date(earliest.year, earliest.month, 1);
    const endDate = new Date(latest.year, latest.month + 1, 0);
    form.setValue('periodStart', startDate.toISOString().split('T')[0]);
    form.setValue('periodEnd', endDate.toISOString().split('T')[0]);
  }, [selectedMonths, form]);

  useEffect(() => {
    if (ownerId) {
      const params: Record<string, string> = { ownerId };
      if (periodStart) params.periodStart = periodStart;
      if (periodEnd) params.periodEnd = periodEnd;
      settlementsApi.preview(params).then((res) => {
        const d = res.data.data;
        form.setValue('totalRents', d.totalRents, { shouldValidate: true });
        form.setValue('commissions', d.totalCommissions, { shouldValidate: true });
        form.setValue('expenses', d.totalExpenses, { shouldValidate: true });
      }).catch(console.error);
    } else {
      form.setValue('totalRents', 0, { shouldValidate: true });
      form.setValue('commissions', 0, { shouldValidate: true });
      form.setValue('expenses', 0, { shouldValidate: true });
    }
  }, [ownerId, periodStart, periodEnd, form]);

  const createMutation = useMutation({
    mutationFn: (data: SettlementFormData) => settlementsApi.create(data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settlements'] });
      queryClient.invalidateQueries({ queryKey: ['settlements-stats'] });
      queryClient.invalidateQueries({ queryKey: ['settlements-pending-owners'] });
      toast.success('Décompte créé avec succès');
      setDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors de la création du décompte');
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => settlementsApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settlements'] });
      queryClient.invalidateQueries({ queryKey: ['settlements-stats'] });
      queryClient.invalidateQueries({ queryKey: ['settlements-pending-owners'] });
      toast.success('Statut mis à jour avec succès');
    },
    onError: () => {
      toast.error("Erreur lors de la mise à jour du statut");
    },
  });

  const handleCreate = () => {
    setEditingSettlement(null);
    setSelectedMonths(new Set());
    form.reset({
      ownerId: '',
      periodStart: '',
      periodEnd: '',
      totalRents: 0,
      commissions: 0,
      expenses: 0,
      notes: '',
    });
    setDialogOpen(true);
  };

  const handleMarkAsPaid = (settlement: Settlement) => {
    updateStatusMutation.mutate({ id: settlement.id, status: 'PAID' });
  };

  const onSubmit = (data: SettlementFormData) => {
    createMutation.mutate(data);
  };

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const columns: ColumnDef<Settlement>[] = [
    {
      id: 'owner',
      header: 'Propriétaire',
      cell: ({ row }) => (
        <span className="font-medium">
          {row.original.owner.firstName} {row.original.owner.lastName}
        </span>
      ),
    },
    {
      id: 'period',
      header: 'Période',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {formatDate(row.original.periodStart)} - {formatDate(row.original.periodEnd)}
        </span>
      ),
    },
    {
      accessorKey: 'totalRents',
      header: 'Loyers',
      enableSorting: true,
      cell: ({ row }) => formatCurrency(row.original.totalRents),
    },
    {
      accessorKey: 'totalCommissions',
      header: 'Commissions',
      cell: ({ row }) => formatCurrency(row.original.totalCommissions),
    },
    {
      accessorKey: 'totalExpenses',
      header: 'Dépenses',
      cell: ({ row }) => formatCurrency(row.original.totalExpenses),
    },
    {
      accessorKey: 'netAmount',
      header: 'Net à payer',
      enableSorting: true,
      cell: ({ row }) => (
        <span className="font-semibold">{formatCurrency(row.original.netAmount)}</span>
      ),
    },
    {
      id: 'status',
      header: 'Statut',
      cell: ({ row }) => {
        const status = row.original.status.toUpperCase();
        const config = statusConfig[status] ?? { label: status, variant: 'outline' as const };
        const colorClass = status === 'PENDING' ? 'text-orange-600 border-orange-300' : 'text-green-600 border-green-300';
        return (
          <Badge variant={config.variant} className={colorClass}>
            {config.label}
          </Badge>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const status = row.original.status.toUpperCase();
        return (
          <div className="flex items-center gap-1">
            {status === 'PENDING' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleMarkAsPaid(row.original)}
                disabled={updateStatusMutation.isPending}
              >
                <CheckCircle2 className="h-4 w-4 mr-1 text-green-600" />
                Marquer payé
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPrintSettlementId(row.original.id)}
            >
              <Printer className="h-4 w-4" />
            </Button>
            <SharePdfButton filename={`decompte-${row.original.owner.firstName}-${row.original.owner.lastName}`}>
              <SettlementPrint
                settlement={row.original as any}
                payments={[]}
                expenses={[]}
                maintenance={[]}
                agency={user?.agency}
              />
            </SharePdfButton>
          </div>
        );
      },
    },
  ];

  const isSubmitting = createMutation.isPending;

  return (
    <div className="space-y-6">
      <PageHeader title="Décomptes" description="Gérez les décomptes propriétaires">
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nouveau décompte
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Clock className="h-4 w-4 text-orange-500" />
              Total en attente
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-orange-600">{formatCurrency(stats?.totalPending ?? 0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-green-500" />
              Total payé
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">{formatCurrency(stats?.totalPaid ?? 0)}</p>
          </CardContent>
        </Card>
      </div>

      {pendingOwners && pendingOwners.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-orange-500" />
              Propriétaires en attente de reversement
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {pendingOwners.slice(0, 5).map((owner: any) => (
              <div key={owner.id} className="flex items-center justify-between py-2 border-b last:border-0">
                <div>
                  <p className="font-medium text-sm">{owner.firstName} {owner.lastName}</p>
                  <p className="text-xs text-muted-foreground">
                    {owner.hasPendingSettlement
                      ? `Décompte créé (${formatCurrency(owner.totalSettled)}) en attente de paiement`
                      : `Loyers perçus: ${formatCurrency(owner.totalPayments)} · aucun décompte créé`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-sm text-orange-600">{formatCurrency(owner.pendingAmount)}</p>
                  <p className="text-xs text-muted-foreground">
                    {owner.hasPendingSettlement ? 'à payer' : 'non décompté'}
                  </p>
                </div>
              </div>
            ))}
            {pendingOwners.length > 5 && (
              <p className="text-xs text-muted-foreground text-center pt-1">
                + {pendingOwners.length - 5} autre(s) propriétaire(s)
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Rechercher par propriétaire..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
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
        <ErrorState message="Une erreur est survenue lors du chargement des décomptes." onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={settlements ?? []}
          onSearch={handleSearchChange}
          searchPlaceholder="Rechercher par propriétaire..."
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nouveau décompte</DialogTitle>
            <DialogDescription>
              Créez un nouveau décompte pour un propriétaire.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label>Propriétaire <span className="text-destructive">*</span></Label>
              <Select value={form.watch('ownerId')} onValueChange={(v) => form.setValue('ownerId', v, { shouldValidate: true })}>
                <SelectTrigger className={form.formState.errors.ownerId ? 'border-destructive' : ''}>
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
              {form.formState.errors.ownerId && <p className="text-xs text-destructive">{form.formState.errors.ownerId.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Choisir les mois à reverser</Label>
              {!ownerId ? (
                <p className="text-sm text-muted-foreground">Sélectionnez d'abord un propriétaire.</p>
              ) : monthsLoading ? (
                <div className="flex gap-2 flex-wrap">
                  <Skeleton className="h-16 w-32" />
                  <Skeleton className="h-16 w-32" />
                </div>
              ) : availableMonths && availableMonths.length > 0 ? (
                <div className="flex gap-2 flex-wrap">
                  {availableMonths.map((m) => {
                    const key = `${m.year}-${m.month}`;
                    const selected = selectedMonths.has(key);
                    const label = new Date(m.year, m.month).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          const next = new Set(selectedMonths);
                          if (selected) next.delete(key); else next.add(key);
                          setSelectedMonths(next);
                        }}
                        className={`flex flex-col items-center justify-center p-3 rounded-lg border text-sm min-w-[130px] transition-colors ${
                          selected
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-card hover:bg-accent border-border'
                        }`}
                      >
                        <span className="font-medium capitalize">{label}</span>
                        <span className="text-xs mt-1 opacity-80">{formatCurrency(m.totalRents)}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Aucun mois disponible pour ce propriétaire.</p>
              )}
              {selectedMonths.size > 0 && (
                <p className="text-xs text-muted-foreground">
                  {selectedMonths.size} mois sélectionné(s) · du {periodStart || '...'} au {periodEnd || '...'}
                </p>
              )}
              {form.formState.errors.periodStart && (
                <p className="text-xs text-destructive">Veuillez sélectionner au moins un mois.</p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="totalRents">Total loyers</Label>
                <Input id="totalRents" type="number" min="0" {...form.register('totalRents', { valueAsNumber: true })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="commissions">Commissions</Label>
                <Input id="commissions" type="number" min="0" {...form.register('commissions', { valueAsNumber: true })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="expenses">Dépenses</Label>
                <Input id="expenses" type="number" min="0" {...form.register('expenses', { valueAsNumber: true })} />
              </div>
            </div>

            <Card>
              <CardContent className="pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Net à payer</span>
                  <span className="text-xl font-bold">{formatCurrency(netAmount)}</span>
                </div>
              </CardContent>
            </Card>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setDialogOpen(false); form.reset(); }}>
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Création...' : 'Créer le décompte'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <div className="hidden">
        {printReportData && (
          <SettlementPrint
            ref={printRef}
            settlement={printReportData.settlement}
            payments={printReportData.payments}
            expenses={printReportData.expenses}
            maintenance={printReportData.maintenance}
            agency={user?.agency}
          />
        )}
      </div>
    </div>
  );
}
