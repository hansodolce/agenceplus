import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import type { ColumnDef } from '@tanstack/react-table';
import { commissionsApi } from '@/services/api';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency, formatDate } from '@/lib/utils';
import { RefreshCw, DollarSign, TrendingUp, Receipt } from 'lucide-react';

interface Commission {
  id: string;
  type: string;
  amount: number;
  rate: number;
  contract: { reference: string };
  payment: { receiptNumber: string };
  createdAt: string;
}

interface CommissionStats {
  totalManagement: number;
  totalLocation: number;
  totalRenewal: number;
  grandTotal: number;
}

const typeConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  MANAGEMENT: { label: 'Gestion', variant: 'default' },
  LOCATION: { label: 'Location', variant: 'secondary' },
  RENEWAL: { label: 'Renouvellement', variant: 'outline' },
};

const TYPE_OPTIONS = [
  { value: 'ALL', label: 'Tous les types' },
  { value: 'MANAGEMENT', label: 'Gestion' },
  { value: 'LOCATION', label: 'Location' },
  { value: 'RENEWAL', label: 'Renouvellement' },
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

export function CommissionsPage() {
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const { data: commissions, isLoading, isError, refetch } = useQuery({
    queryKey: ['commissions', typeFilter, startDate, endDate],
    queryFn: () =>
      commissionsApi.list({
        ...(typeFilter !== 'ALL' ? { type: typeFilter } : {}),
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
      }),
    select: (res) => res.data.data as Commission[],
  });

  const { data: stats } = useQuery({
    queryKey: ['commissions-stats'],
    queryFn: () => commissionsApi.getStats(),
    select: (res) => {
      const data = res.data.data;
      let totalManagement = 0;
      let totalLocation = 0;
      let totalRenewal = 0;

      data.byType?.forEach((t: any) => {
        const type = t.type.toUpperCase();
        if (type === 'MANAGEMENT') totalManagement += t.total;
        if (type === 'LOCATION') totalLocation += t.total;
        if (type === 'RENEWAL') totalRenewal += t.total;
      });

      return {
        totalManagement,
        totalLocation,
        totalRenewal,
        grandTotal: data.summary?.totalCommission || 0
      } as CommissionStats;
    },
  });

  const columns: ColumnDef<Commission>[] = [
    {
      accessorKey: 'type',
      header: 'Type',
      cell: ({ row }) => {
        const config = typeConfig[row.original.type] ?? { label: row.original.type, variant: 'outline' as const };
        return <Badge variant={config.variant}>{config.label}</Badge>;
      },
    },
    {
      accessorKey: 'amount',
      header: 'Montant',
      enableSorting: true,
      cell: ({ row }) => formatCurrency(row.original.amount),
    },
    {
      accessorKey: 'rate',
      header: 'Taux',
      cell: ({ row }) => `${row.original.rate}%`,
    },
    {
      id: 'contract',
      header: 'Contrat',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{row.original.contract.reference}</span>
      ),
    },
    {
      id: 'payment',
      header: 'Paiement',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{row.original.payment.receiptNumber}</span>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Date',
      enableSorting: true,
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Commissions" description="Consultez les commissions générées" />

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Gestion
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(stats?.totalManagement ?? 0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Location
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(stats?.totalLocation ?? 0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Receipt className="h-4 w-4" />
              Renouvellement
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(stats?.totalRenewal ?? 0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              Total
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(stats?.grandTotal ?? 0)}</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-4">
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
        <div className="flex items-center gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Du</Label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-9" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Au</Label>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-9" />
          </div>
        </div>
      </div>

      {isError ? (
        <ErrorState message="Une erreur est survenue lors du chargement des commissions." onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={commissions ?? []}
        />
      )}
    </div>
  );
}
