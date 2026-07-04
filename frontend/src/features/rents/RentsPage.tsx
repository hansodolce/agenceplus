import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { rentsApi, paymentsApi } from '@/services/api';
import { DataTable } from '@/components/ui/data-table';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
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
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Rent } from '@/types';
import { Search, RefreshCw, CalendarDays, Receipt, Printer } from 'lucide-react';
import { SharePdfButton } from '@/components/ui/SharePdfButton';
import { useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import { RentReceiptPrint } from '@/components/print/RentReceiptPrint';
import { useAuthStore } from '@/stores/authStore';

const paymentSchema = z.object({
  contractId: z.string().min(1, 'Le contrat est requis'),
  rentId: z.string().min(1, 'Le loyer est requis'),
  paymentDate: z.string().min(1, 'La date de paiement est requise'),
  amount: z.coerce.number().min(1, 'Le montant doit être supérieur à 0'),
  method: z.enum(['CASH', 'MOBILE_MONEY', 'TRANSFER', 'CHECK', 'OTHER']),
  reference: z.string().optional(),
  fees: z.coerce.number().min(0).default(0),
  notes: z.string().optional(),
});

type PaymentFormData = z.infer<typeof paymentSchema>;

const METHOD_OPTIONS = [
  { value: 'CASH', label: 'Espèces' },
  { value: 'MOBILE_MONEY', label: 'Mobile Money' },
  { value: 'TRANSFER', label: 'Virement' },
  { value: 'CHECK', label: 'Chèque' },
  { value: 'OTHER', label: 'Autre' },
];

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  PENDING: { label: 'En attente', variant: 'outline' },
  PARTIALLY_PAID: { label: 'Partiel', variant: 'secondary' },
  PAID: { label: 'Payé', variant: 'default' },
  OVERDUE: { label: 'En retard', variant: 'destructive' },
};

const statusColors: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100/80',
  PARTIALLY_PAID: 'bg-blue-100 text-blue-800 hover:bg-blue-100/80',
  PAID: 'bg-green-100 text-green-800 hover:bg-green-100/80',
  OVERDUE: 'bg-red-100 text-red-800 hover:bg-red-100/80',
};

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <CalendarDays className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">Aucun loyer</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Aucun appel de loyer trouvé pour ces critères.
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

export function RentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  
  const currentMonth = (new Date().getMonth() + 1).toString();
  const currentYear = new Date().getFullYear().toString();
  const [month, setMonth] = useState(currentMonth);
  const [year, setYear] = useState(currentYear);

  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [selectedRent, setSelectedRent] = useState<Rent | null>(null);
  const [rentToPrint, setRentToPrint] = useState<Rent | null>(null);
  
  const printRef = useRef<HTMLDivElement>(null);
  const user = useAuthStore((state) => state.user);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: 'Quittance-Loyer',
  });

  const form = useForm<PaymentFormData>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      contractId: '',
      rentId: '',
      paymentDate: new Date().toISOString().split('T')[0],
      amount: 0,
      method: 'CASH',
      reference: '',
      fees: 0,
      notes: '',
    },
  });

  const { data: rents, isLoading, isError, refetch } = useQuery({
    queryKey: ['rents', search, statusFilter, month, year],
    queryFn: () =>
      rentsApi.list({
        ...(search ? { search } : {}),
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
        ...(month !== 'ALL' ? { month } : {}),
        ...(year !== 'ALL' ? { year } : {}),
      }),
    select: (res) => res.data.data as Rent[],
  });

  const paymentMutation = useMutation({
    mutationFn: (data: PaymentFormData) => paymentsApi.create(data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rents'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-revenue'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-payment'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-recent-activity'] });
      toast.success('Paiement enregistré avec succès');
      setPaymentDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast.error("Erreur lors de l'enregistrement du paiement");
    },
  });

  const handleEncaisser = (rent: Rent) => {
    setSelectedRent(rent);
    const amountRemaining = rent.amountDue - rent.amountPaid;
    form.reset({
      contractId: rent.contract.id,
      rentId: rent.id,
      paymentDate: new Date().toISOString().split('T')[0],
      amount: amountRemaining > 0 ? amountRemaining : 0,
      method: 'CASH',
      reference: '',
      fees: 0,
      notes: `Paiement pour le loyer du ${formatDate(rent.dueDate)}`,
    });
    setPaymentDialogOpen(true);
  };

  const onSubmitPayment = (data: PaymentFormData) => {
    paymentMutation.mutate(data);
  };

  const handlePrintReceipt = (rent: Rent) => {
    setRentToPrint(rent);
    // Slight delay to ensure state is set before printing
    setTimeout(() => handlePrint(), 100);
  };

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const columns: ColumnDef<Rent>[] = [
    {
      accessorKey: 'dueDate',
      header: 'Date d\'échéance',
      cell: ({ row }) => <span className="font-medium">{formatDate(row.original.dueDate)}</span>,
    },
    {
      id: 'tenant',
      header: 'Locataire',
      cell: ({ row }) => (
        <span className="text-sm">
          {row.original.contract.tenant.firstName} {row.original.contract.tenant.lastName}
        </span>
      ),
    },
    {
      id: 'property',
      header: 'Bien / Unité',
      cell: ({ row }) => {
        const { property, unit } = row.original.contract;
        return (
          <span className="text-sm text-muted-foreground">
            {unit ? unit.name : property ? property.name : '—'}
          </span>
        );
      },
    },
    {
      accessorKey: 'amountDue',
      header: 'Montant dû',
      cell: ({ row }) => formatCurrency(row.original.amountDue),
    },
    {
      accessorKey: 'amountPaid',
      header: 'Montant payé',
      cell: ({ row }) => <span className="text-green-600">{formatCurrency(row.original.amountPaid)}</span>,
    },
    {
      id: 'paidAt',
      header: 'Date de paiement',
      cell: ({ row }) => {
        const paidAt = row.original.paidAt;
        return paidAt ? (
          <span className="text-sm">{formatDate(paidAt)}</span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Statut',
      cell: ({ row }) => {
        const config = statusConfig[row.original.status] ?? { label: row.original.status, variant: 'outline' as const };
        return (
          <Badge variant={config.variant} className={statusColors[row.original.status]}>
            {config.label}
          </Badge>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const rent = row.original;
        const isFullyPaid = rent.status === 'PAID';
        return (
          <div className="flex items-center gap-2">
            {!isFullyPaid && (
              <Button size="sm" onClick={() => handleEncaisser(rent)}>
                <Receipt className="mr-2 h-4 w-4" />
                Encaisser
              </Button>
            )}
            {isFullyPaid && (
              <Button size="sm" variant="outline" onClick={() => handlePrintReceipt(rent)}>
                <Printer className="h-4 w-4" />
              </Button>
            )}
            <SharePdfButton filename={`quittance-${rent.contract.reference}-${formatDate(rent.dueDate)}`}>
              <RentReceiptPrint rent={rent} agency={user?.agency} />
            </SharePdfButton>
          </div>
        );
      },
    },
  ];

  const months = [
    { value: 'ALL', label: 'Tous les mois' },
    { value: '1', label: 'Janvier' },
    { value: '2', label: 'Février' },
    { value: '3', label: 'Mars' },
    { value: '4', label: 'Avril' },
    { value: '5', label: 'Mai' },
    { value: '6', label: 'Juin' },
    { value: '7', label: 'Juillet' },
    { value: '8', label: 'Août' },
    { value: '9', label: 'Septembre' },
    { value: '10', label: 'Octobre' },
    { value: '11', label: 'Novembre' },
    { value: '12', label: 'Décembre' },
  ];

  const years = [
    { value: 'ALL', label: 'Toutes les années' },
    { value: '2024', label: '2024' },
    { value: '2025', label: '2025' },
    { value: '2026', label: '2026' },
    { value: '2027', label: '2027' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Loyers" description="Gérez les appels de loyers et encaissez les paiements" />

      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[250px] max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Rechercher (Locataire, Réf)..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>
        
        <Select value={month} onValueChange={setMonth}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Mois" />
          </SelectTrigger>
          <SelectContent>
            {months.map((m) => (
              <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={year} onValueChange={setYear}>
          <SelectTrigger className="w-[130px]">
            <SelectValue placeholder="Année" />
          </SelectTrigger>
          <SelectContent>
            {years.map((y) => (
              <SelectItem key={y.value} value={y.value}>{y.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tous les statuts</SelectItem>
            <SelectItem value="PENDING">En attente</SelectItem>
            <SelectItem value="PARTIALLY_PAID">Partiel</SelectItem>
            <SelectItem value="PAID">Payé</SelectItem>
            <SelectItem value="OVERDUE">En retard</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <ErrorState message="Une erreur est survenue lors du chargement des loyers." onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : rents && rents.length === 0 ? (
        <EmptyState />
      ) : (
        <DataTable
          columns={columns}
          data={rents ?? []}
          onSearch={handleSearchChange}
          searchPlaceholder="Rechercher..."
        />
      )}

      {/* Modal d'encaissement */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Encaisser un loyer</DialogTitle>
            <DialogDescription>
              Enregistrez le paiement pour ce loyer.
            </DialogDescription>
          </DialogHeader>

          {selectedRent && (
            <Card className="mb-4">
              <CardContent className="pt-4 text-sm space-y-1">
                <p><strong>Locataire :</strong> {selectedRent.contract.tenant.firstName} {selectedRent.contract.tenant.lastName}</p>
                <p><strong>Contrat :</strong> {selectedRent.contract.reference}</p>
                <p><strong>Montant dû total :</strong> {formatCurrency(selectedRent.amountDue)}</p>
                <p><strong>Reste à payer :</strong> <span className="font-semibold text-destructive">{formatCurrency(selectedRent.amountDue - selectedRent.amountPaid)}</span></p>
              </CardContent>
            </Card>
          )}

          <form onSubmit={form.handleSubmit(onSubmitPayment)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="paymentDate">Date de paiement <span className="text-destructive">*</span></Label>
                <Input id="paymentDate" type="date" {...form.register('paymentDate')} error={!!form.formState.errors.paymentDate} />
                {form.formState.errors.paymentDate && <p className="text-xs text-destructive">{form.formState.errors.paymentDate.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="method">Méthode <span className="text-destructive">*</span></Label>
                <Select value={form.watch('method')} onValueChange={(v) => form.setValue('method', v as PaymentFormData['method'])}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {METHOD_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="amount">Montant payé <span className="text-destructive">*</span></Label>
                <Input id="amount" type="number" min="0" step="0.01" {...form.register('amount', { valueAsNumber: true })} error={!!form.formState.errors.amount} />
                {form.formState.errors.amount && <p className="text-xs text-destructive">{form.formState.errors.amount.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="fees">Frais annexes</Label>
                <Input id="fees" type="number" min="0" step="0.01" {...form.register('fees', { valueAsNumber: true })} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="reference">Référence (Chèque, Virement, etc.)</Label>
              <Input id="reference" {...form.register('reference')} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" {...form.register('notes')} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPaymentDialogOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={paymentMutation.isPending}>
                {paymentMutation.isPending ? 'Enregistrement...' : 'Enregistrer le paiement'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Composant caché pour l'impression */}
      <div className="hidden">
        {rentToPrint && <RentReceiptPrint ref={printRef} rent={rentToPrint} agency={user?.agency} />}
      </div>
    </div>
  );
}
