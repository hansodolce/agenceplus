import { useState, useCallback, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { paymentsApi, contractsApi } from '@/services/api';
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
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Payment, Contract } from '@/types';
import {
  Plus,
  Search,
  Trash2,
  RefreshCw,
  Receipt,
  ArrowUpDown,
} from 'lucide-react';

const paymentSchema = z.object({
  contractId: z.string().min(1, 'Le contrat est requis'),
  paymentDate: z.string().min(1, 'La date de paiement est requise'),
  amount: z.coerce.number().min(1, 'Le montant doit être supérieur à 0'),
  method: z.enum(['CASH', 'MOBILE_MONEY', 'TRANSFER', 'CHECK', 'OTHER']),
  reference: z.string().optional(),
  fees: z.coerce.number().min(0).default(0),
  notes: z.string().optional(),
});

type PaymentFormData = z.infer<typeof paymentSchema>;

const methodConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  CASH: { label: 'Espèces', variant: 'default' },
  MOBILE_MONEY: { label: 'Mobile Money', variant: 'secondary' },
  TRANSFER: { label: 'Virement', variant: 'outline' },
  CHECK: { label: 'Chèque', variant: 'destructive' },
  OTHER: { label: 'Autre', variant: 'outline' },
};

const methodColors: Record<string, string> = {
  CASH: 'bg-green-100 text-green-800 hover:bg-green-100/80',
  MOBILE_MONEY: 'bg-blue-100 text-blue-800 hover:bg-blue-100/80',
  TRANSFER: 'bg-purple-100 text-purple-800 hover:bg-purple-100/80',
  CHECK: 'bg-orange-100 text-orange-800 hover:bg-orange-100/80',
  OTHER: 'bg-gray-100 text-gray-800 hover:bg-gray-100/80',
};

const METHOD_OPTIONS = [
  { value: 'ALL', label: 'Toutes les méthodes' },
  { value: 'CASH', label: 'Espèces' },
  { value: 'MOBILE_MONEY', label: 'Mobile Money' },
  { value: 'TRANSFER', label: 'Virement' },
  { value: 'CHECK', label: 'Chèque' },
  { value: 'OTHER', label: 'Autre' },
];

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <Receipt className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">Aucun paiement</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Aucun paiement enregistré pour le moment.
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

export function PaymentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingPayment, setDeletingPayment] = useState<Payment | null>(null);
  const [contractSearch, setContractSearch] = useState('');

  const form = useForm<PaymentFormData>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      contractId: '',
      paymentDate: new Date().toISOString().split('T')[0],
      amount: 0,
      method: 'CASH',
      reference: '',
      fees: 0,
      notes: '',
    },
  });

  const { data: payments, isLoading, isError, refetch } = useQuery({
    queryKey: ['payments', search, methodFilter],
    queryFn: () =>
      paymentsApi.list({
        ...(search ? { search } : {}),
        ...(methodFilter !== 'ALL' ? { method: methodFilter } : {}),
      }),
    select: (res) => res.data.data as Payment[],
  });

  const { data: contractsData } = useQuery({
    queryKey: ['contracts-for-payment', dialogOpen],
    queryFn: () => contractsApi.list({ status: 'ACTIVE', limit: '100' }),
    select: (res) => res.data.data as Contract[],
    enabled: dialogOpen,
  });

  const contracts = contractsData ?? [];

  const filteredContracts = useMemo(
    () => contracts.filter((c) =>
      c.reference.toLowerCase().includes(contractSearch.toLowerCase()) ||
      `${c.tenant.firstName} ${c.tenant.lastName}`.toLowerCase().includes(contractSearch.toLowerCase())
    ),
    [contracts, contractSearch],
  );

  const selectedContractId = form.watch('contractId');
  const selectedContract = useMemo(
    () => contracts.find((c) => c.id === selectedContractId),
    [contracts, selectedContractId],
  );

  const createMutation = useMutation({
    mutationFn: (data: PaymentFormData) => paymentsApi.create(data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      toast.success('Paiement enregistré avec succès');
      setDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast.error("Erreur lors de l'enregistrement du paiement");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => paymentsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      toast.success('Paiement supprimé avec succès');
      setDeleteDialogOpen(false);
      setDeletingPayment(null);
    },
    onError: () => {
      toast.error('Erreur lors de la suppression du paiement');
    },
  });

  const handleCreate = () => {
    form.reset({
      contractId: '',
      paymentDate: new Date().toISOString().split('T')[0],
      amount: 0,
      method: 'CASH',
      reference: '',
      fees: 0,
      notes: '',
    });
    setContractSearch('');
    setDialogOpen(true);
  };

  const handleDelete = (payment: Payment) => {
    setDeletingPayment(payment);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (deletingPayment) {
      deleteMutation.mutate(deletingPayment.id);
    }
  };

  const onSubmit = (data: PaymentFormData) => {
    createMutation.mutate(data);
  };

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const columns: ColumnDef<Payment>[] = [
    {
      accessorKey: 'receiptNumber',
      header: 'Reçu',
      cell: ({ row }) => (
        <span className="font-medium">{row.original.receiptNumber ?? '—'}</span>
      ),
    },
    {
      id: 'tenant',
      header: 'Locataire',
      cell: ({ row }) => (
        <span className="text-sm">
          {row.original.tenant.firstName} {row.original.tenant.lastName}
        </span>
      ),
    },
    {
      id: 'contract',
      header: 'Contrat',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{row.original.contract.reference}</span>
      ),
    },
    {
      accessorKey: 'amount',
      header: 'Montant',
      enableSorting: true,
      cell: ({ row }) => formatCurrency(row.original.amount),
    },
    {
      accessorKey: 'method',
      header: 'Méthode',
      cell: ({ row }) => {
        const config = methodConfig[row.original.method] ?? { label: row.original.method, variant: 'outline' as const };
        return (
          <Badge variant={config.variant} className={methodColors[row.original.method]}>
            {config.label}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'paymentDate',
      header: 'Date',
      enableSorting: true,
      cell: ({ row }) => formatDate(row.original.paymentDate),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => handleDelete(row.original)} title="Supprimer">
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      ),
    },
  ];

  const isSubmitting = createMutation.isPending;

  return (
    <div className="space-y-6">
      <PageHeader title="Paiements" description="Gérez les paiements des loyers">
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nouveau paiement
        </Button>
      </PageHeader>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Rechercher par reçu ou locataire..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={methodFilter} onValueChange={setMethodFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {METHOD_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <ErrorState message="Une erreur est survenue lors du chargement des paiements." onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : payments && payments.length === 0 ? (
        <EmptyState />
      ) : (
        <DataTable
          columns={columns}
          data={payments ?? []}
          onSearch={handleSearchChange}
          searchPlaceholder="Rechercher par reçu ou locataire..."
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nouveau paiement</DialogTitle>
            <DialogDescription>
              Enregistrez un nouveau paiement de loyer.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label>Contrat <span className="text-destructive">*</span></Label>
              <Input
                placeholder="Rechercher un contrat..."
                value={contractSearch}
                onChange={(e) => setContractSearch(e.target.value)}
                className="mb-2"
              />
              <Select value={form.watch('contractId')} onValueChange={(v) => form.setValue('contractId', v, { shouldValidate: true })}>
                <SelectTrigger className={form.formState.errors.contractId ? 'border-destructive' : ''}>
                  <SelectValue placeholder="Sélectionner un contrat" />
                </SelectTrigger>
                <SelectContent>
                  {filteredContracts.length === 0 ? (
                    <p className="p-2 text-sm text-muted-foreground">Aucun contrat trouvé</p>
                  ) : (
                    filteredContracts.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.reference} - {c.tenant.firstName} {c.tenant.lastName}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              {form.formState.errors.contractId && (
                <p className="text-xs text-destructive">{form.formState.errors.contractId.message}</p>
              )}
            </div>

            {selectedContract && (
              <Card>
                <CardContent className="pt-4 text-sm space-y-1">
                  <p><strong>Locataire :</strong> {selectedContract.tenant.firstName} {selectedContract.tenant.lastName}</p>
                  <p><strong>Référence :</strong> {selectedContract.reference}</p>
                  <p><strong>Montant du loyer :</strong> {formatCurrency(selectedContract.rentAmount)}</p>
                </CardContent>
              </Card>
            )}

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
                    {METHOD_OPTIONS.filter((o) => o.value !== 'ALL').map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="amount">Montant <span className="text-destructive">*</span></Label>
                <Input id="amount" type="number" min="0" {...form.register('amount', { valueAsNumber: true })} error={!!form.formState.errors.amount} />
                {form.formState.errors.amount && <p className="text-xs text-destructive">{form.formState.errors.amount.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="fees">Frais</Label>
                <Input id="fees" type="number" min="0" {...form.register('fees', { valueAsNumber: true })} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="reference">Référence</Label>
              <Input id="reference" {...form.register('reference')} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" {...form.register('notes')} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setDialogOpen(false); form.reset(); }}>
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Enregistrement...' : 'Enregistrer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer le paiement</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer ce paiement ? Cette action est irréversible.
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
