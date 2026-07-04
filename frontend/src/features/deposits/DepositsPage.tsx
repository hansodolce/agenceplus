import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { useAuthStore } from '@/stores/authStore';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { depositsApi } from '@/services/api';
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
import { formatCurrency, formatDate } from '@/lib/utils';
import { ShieldCheck } from 'lucide-react';
import { SharePdfButton } from '@/components/ui/SharePdfButton';
import { DepositPrint } from '@/components/print/DepositPrint';

interface Deposit {
  id: string;
  reference: string;
  tenant: { firstName: string; lastName: string };
  propertyOrUnit: string;
  depositAmount: number;
  depositRefundAmount: number | null;
  depositDeductions: number | null;
  depositStatus: string;
}

const refundSchema = z.object({
  refundAmount: z.number().min(0),
  deductions: z.number().min(0),
});

type RefundFormData = z.infer<typeof refundSchema>;

export function DepositsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [refundDialog, setRefundDialog] = useState<Deposit | null>(null);
  const user = useAuthStore((state) => state.user);

  const { data: depositsData, isLoading } = useQuery({
    queryKey: ['deposits', search],
    queryFn: () => depositsApi.list({ search }),
    select: (res) => res.data.data as Deposit[],
  });

  const form = useForm<RefundFormData>({
    resolver: zodResolver(refundSchema),
    defaultValues: {
      refundAmount: 0,
      deductions: 0,
    },
  });

  const refundMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: RefundFormData }) =>
      depositsApi.refund(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deposits'] });
      toast.success('Caution restituée avec succès');
      setRefundDialog(null);
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors de la restitution');
    },
  });

  const handleOpenRefund = (deposit: Deposit) => {
    setRefundDialog(deposit);
    const maxRefund = (deposit.depositAmount || 0) - (deposit.depositRefundAmount || 0) - (deposit.depositDeductions || 0);
    form.reset({
      refundAmount: maxRefund > 0 ? maxRefund : 0,
      deductions: 0,
    });
  };

  const onSubmit = (data: RefundFormData) => {
    if (!refundDialog) return;
    const maxAllowed = (refundDialog.depositAmount || 0) - (refundDialog.depositRefundAmount || 0) - (refundDialog.depositDeductions || 0);
    if (data.refundAmount + data.deductions > maxAllowed) {
      toast.error(`Le total (restitution + retenue) ne peut dépasser ${formatCurrency(maxAllowed)}`);
      return;
    }
    refundMutation.mutate({ id: refundDialog.id, data });
  };

  const columns: ColumnDef<Deposit>[] = [
    {
      accessorKey: 'reference',
      header: 'Contrat',
      cell: ({ row }) => <span className="font-medium">{row.original.reference}</span>,
    },
    {
      id: 'tenant',
      header: 'Locataire',
      cell: ({ row }) => `${row.original.tenant.firstName} ${row.original.tenant.lastName}`,
    },
    {
      accessorKey: 'propertyOrUnit',
      header: 'Bien',
    },
    {
      accessorKey: 'depositAmount',
      header: 'Montant Caution',
      cell: ({ row }) => formatCurrency(row.original.depositAmount),
    },
    {
      id: 'refunded',
      header: 'Restitué / Retenu',
      cell: ({ row }) => {
        const refunded = row.original.depositRefundAmount || 0;
        const deductions = row.original.depositDeductions || 0;
        if (refunded === 0 && deductions === 0) return '—';
        return (
          <div className="flex flex-col text-xs">
            {refunded > 0 && <span className="text-green-600">Restitué: {formatCurrency(refunded)}</span>}
            {deductions > 0 && <span className="text-destructive">Retenu: {formatCurrency(deductions)}</span>}
          </div>
        );
      },
    },
    {
      accessorKey: 'depositStatus',
      header: 'Statut',
      cell: ({ row }) => {
        const status = row.original.depositStatus;
        if (status === 'REFUNDED') return <Badge variant="secondary">Restituée</Badge>;
        if (status === 'PARTIALLY_REFUNDED') return <Badge variant="outline">Restit. Partielle</Badge>;
        return <Badge>Conservée</Badge>;
      },
    },
    {
      id: 'actions',
      cell: ({ row }) => {
        const d = row.original;
        return (
          <div className="flex items-center gap-2">
            {d.depositStatus !== 'REFUNDED' && (
              <Button variant="outline" size="sm" onClick={() => handleOpenRefund(d)}>
                Restituer
              </Button>
            )}
            <SharePdfButton filename={`caution-${d.reference}`}>
              <DepositPrint
                reference={d.reference}
                tenant={d.tenant}
                propertyOrUnit={d.propertyOrUnit}
                depositAmount={d.depositAmount}
                depositRefundAmount={d.depositRefundAmount}
                depositDeductions={d.depositDeductions}
                depositStatus={d.depositStatus}
                agency={user?.agency}
              />
            </SharePdfButton>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cautions"
        description="Gérez les dépôts de garantie des locataires"
      >
        <ShieldCheck className="h-8 w-8 text-muted-foreground opacity-20 absolute right-4 top-4" />
      </PageHeader>

      <DataTable
        columns={columns}
        data={depositsData ?? []}
        isLoading={isLoading}
        onSearch={setSearch}
        searchPlaceholder="Rechercher par locataire ou contrat..."
      />

      <Dialog open={!!refundDialog} onOpenChange={(open) => !open && setRefundDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restituer la caution</DialogTitle>
            <DialogDescription>
              Contrat: {refundDialog?.reference}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label>Montant initial de la caution</Label>
              <div className="text-lg font-bold">{formatCurrency(refundDialog?.depositAmount || 0)}</div>
              {((refundDialog?.depositRefundAmount || 0) > 0 || (refundDialog?.depositDeductions || 0) > 0) && (
                <div className="text-sm text-muted-foreground">
                  Déjà restitué: {formatCurrency(refundDialog?.depositRefundAmount || 0)} | 
                  Déjà retenu: {formatCurrency(refundDialog?.depositDeductions || 0)}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="refundAmount">Montant à restituer</Label>
                <Input id="refundAmount" type="number" min="0" step="1" {...form.register('refundAmount', { valueAsNumber: true })} />
                {form.formState.errors.refundAmount && (
                  <p className="text-xs text-destructive">{form.formState.errors.refundAmount.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="deductions">Montant retenu (dégâts)</Label>
                <Input id="deductions" type="number" min="0" step="1" {...form.register('deductions', { valueAsNumber: true })} />
                {form.formState.errors.deductions && (
                  <p className="text-xs text-destructive">{form.formState.errors.deductions.message}</p>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRefundDialog(null)}>Annuler</Button>
              <Button type="submit" disabled={refundMutation.isPending}>
                {refundMutation.isPending ? 'En cours...' : 'Valider'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
