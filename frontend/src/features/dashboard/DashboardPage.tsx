import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi, ownersApi, buildingsApi } from '@/services/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn, formatCurrency, formatPercentage } from '@/lib/utils';
import type { DashboardKPIs } from '@/types';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, AreaChart, Area, Cell,
} from 'recharts';
import {
  TrendingUp, TrendingDown, DollarSign, Building2, Users,
  FileText, Percent, CalendarDays, RefreshCw,
  ArrowLeftRight, ShieldCheck,
} from 'lucide-react';

type DateRange = 'today' | 'week' | 'month' | 'quarter' | 'year' | 'custom';

const DATE_RANGES: { key: DateRange; label: string }[] = [
  { key: 'today', label: 'Aujourd\'hui' },
  { key: 'week', label: 'Semaine' },
  { key: 'month', label: 'Mois' },
  { key: 'quarter', label: 'Trimestre' },
  { key: 'year', label: 'Année' },
];

const BAR_COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ef4444'];
const CHART_COLORS = ['#3b82f6', '#22c55e', '#ef4444', '#f59e0b', '#a855f7'];

interface KPICardConfig {
  label: string;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  format: (value: number) => string;
  getValue: (kpis: DashboardKPIs) => number;
}

function KpiCardSkeleton() {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-12 w-12 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-32" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ChartSkeleton({ className }: { className?: string }) {
  return (
    <Card className={cn('col-span-1', className)}>
      <CardHeader>
        <Skeleton className="h-5 w-40" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[300px] w-full rounded-lg" />
      </CardContent>
    </Card>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <FileText className="h-12 w-12 text-muted-foreground/50" />
      <p className="mt-4 text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

type RevenueRanking = {
  id: string;
  label: string;
  revenue: number;
};

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card className="col-span-full">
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

function formatDateInput(d: Date): string {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function DashboardPage() {
  const now = new Date();
  const [dateRange, setDateRange] = useState<DateRange>('month');
  const [startDateInput, setStartDateInput] = useState(formatDateInput(new Date(now.getFullYear(), now.getMonth() - 1, now.getDate())));
  const [endDateInput, setEndDateInput] = useState(formatDateInput(now));

  const params = useMemo(() => {
    return {
      startDate: new Date(startDateInput).toISOString(),
      endDate: new Date(endDateInput).toISOString()
    };
  }, [startDateInput, endDateInput]);

  const handlePreset = (key: DateRange) => {
    setDateRange(key);
    const now2 = new Date();
    let start: Date;
    switch (key) {
      case 'today':
        start = new Date(now2.setHours(0, 0, 0, 0));
        break;
      case 'week':
        start = new Date(now2.setDate(now2.getDate() - 7));
        break;
      case 'month':
        start = new Date(now2.setMonth(now2.getMonth() - 1));
        break;
      case 'quarter':
        start = new Date(now2.setMonth(now2.getMonth() - 3));
        break;
      case 'year':
        start = new Date(now2.setFullYear(now2.getFullYear() - 1));
        break;
      default:
        start = new Date(now2.setMonth(now2.getMonth() - 1));
    }
    setStartDateInput(formatDateInput(start));
    setEndDateInput(formatDateInput(new Date()));
  };
  const {
    data: kpisData,
    isLoading: kpisLoading,
    isError: kpisError,
    refetch: refetchKpis,
  } = useQuery({
    queryKey: ['dashboard-kpis', params.startDate, params.endDate],
    queryFn: () => dashboardApi.getKPIs(params),
    select: (res) => res.data.data as DashboardKPIs,
    staleTime: 30_000,
  });

  const {
    data: revenueData,
    isLoading: revenueLoading,
    isError: revenueError,
    refetch: refetchRevenue,
  } = useQuery({
    queryKey: ['dashboard-revenue', params.startDate, params.endDate],
    queryFn: () => dashboardApi.getRevenueChart(params),
    select: (res) => {
      const raw = res.data.data as { month: string; revenue: number; commissions: number; owneramount: number }[];
      return {
        revenue: raw.map((r) => ({ month: r.month, value: Number(r.revenue) })),
        expenses: raw.map((r) => ({ month: r.month, value: Number(r.commissions) + Number(r.owneramount) })),
      };
    },
    staleTime: 30_000,
  });

  const {
    data: paymentData,
    isLoading: paymentLoading,
    isError: paymentError,
    refetch: refetchPayment,
  } = useQuery({
    queryKey: ['dashboard-payment', params.startDate, params.endDate],
    queryFn: () => dashboardApi.getPaymentChart(params),
    select: (res) => {
      const data = res.data.data as {
        byStatus: { status: string; count: number; amountdue: number; amountpaid: number }[];
      };
      return data.byStatus.map((s) => ({
        status: s.status,
        value: s.count,
      }));
    },
    staleTime: 30_000,
  });

  const {
    data: propertyDist,
    isLoading: propertyLoading,
    isError: propertyError,
    refetch: refetchProperty,
  } = useQuery({
    queryKey: ['dashboard-property-dist'],
    queryFn: () => dashboardApi.getPropertyDistribution(),
    select: (res) => {
      const data = res.data.data as {
        propertiesByType: { type: string; count: number }[];
      };
      return (data.propertiesByType ?? []).map((p: { type: string; count: number }) => ({
        type: p.type,
        count: p.count,
      }));
    },
    staleTime: 120_000,
  });

  const {
    data: ownerRevenue,
    isLoading: ownerRevenueLoading,
    isError: ownerRevenueError,
    refetch: refetchOwnerRevenue,
  } = useQuery({
    queryKey: ['dashboard-owner-revenue', params.startDate, params.endDate],
    queryFn: async () => {
      const ownersRes = await ownersApi.list({ limit: '5', sortBy: 'createdAt', sortOrder: 'desc' });
      const owners = ownersRes.data.data as Array<{ id: string; firstName: string; lastName: string }>;
      const stats = await Promise.all(
        owners.map(async (owner) => {
          const res = await ownersApi.getStats(owner.id, params);
          const data = res.data.data as { totalPaymentsReceived: number; totalNetSettled: number };
          return {
            id: owner.id,
            label: `${owner.firstName} ${owner.lastName}`,
            revenue: Number(data.totalPaymentsReceived ?? data.totalNetSettled ?? 0),
          } satisfies RevenueRanking;
        })
      );
      return stats.sort((a, b) => b.revenue - a.revenue);
    },
    staleTime: 120_000,
  });

  const {
    data: buildingRevenue,
    isLoading: buildingRevenueLoading,
    isError: buildingRevenueError,
    refetch: refetchBuildingRevenue,
  } = useQuery({
    queryKey: ['dashboard-building-revenue', params.startDate, params.endDate],
    queryFn: async () => {
      const buildingsRes = await buildingsApi.list({ limit: '5', sortBy: 'createdAt', sortOrder: 'desc' });
      const buildings = buildingsRes.data.data as Array<{ id: string; name: string }>;
      const stats = await Promise.all(
        buildings.map(async (building) => {
          const res = await buildingsApi.getStats(building.id);
          const data = res.data.data as { totalRevenue: number };
          return {
            id: building.id,
            label: building.name,
            revenue: Number(data.totalRevenue ?? 0),
          } satisfies RevenueRanking;
        })
      );
      return stats.sort((a, b) => b.revenue - a.revenue);
    },
    staleTime: 120_000,
  });

  const hasAnyError = kpisError || revenueError || ownerRevenueError || buildingRevenueError || propertyError;

  const handleRetryAll = () => {
    refetchKpis();
    refetchRevenue();
    refetchOwnerRevenue();
    refetchBuildingRevenue();
    refetchProperty();
  };

  const kpiCards: KPICardConfig[] = [
    {
      label: 'Revenus',
      icon: <DollarSign className="h-6 w-6" />,
      color: '#3b82f6',
      bgColor: 'bg-blue-50 dark:bg-blue-950/50',
      format: formatCurrency,
      getValue: (k) => k.revenue,
    },
    {
      label: 'Loyers encaissés',
      icon: <TrendingUp className="h-6 w-6" />,
      color: '#22c55e',
      bgColor: 'bg-green-50 dark:bg-green-950/50',
      format: formatCurrency,
      getValue: (k) => k.collectedRents,
    },
    {
      label: 'Loyers impayés',
      icon: <TrendingDown className="h-6 w-6" />,
      color: '#ef4444',
      bgColor: 'bg-red-50 dark:bg-red-950/50',
      format: formatCurrency,
      getValue: (k) => k.unpaidRents,
    },
    {
      label: 'Commissions',
      icon: <Percent className="h-6 w-6" />,
      color: '#a855f7',
      bgColor: 'bg-purple-50 dark:bg-purple-950/50',
      format: formatCurrency,
      getValue: (k) => k.commissions,
    },
    {
      label: 'Reversements',
      icon: <ArrowLeftRight className="h-6 w-6" />,
      color: '#f59e0b',
      bgColor: 'bg-amber-50 dark:bg-amber-950/50',
      format: formatCurrency,
      getValue: (k) => k.totalSettled,
    },
    {
      label: 'Cautions',
      icon: <ShieldCheck className="h-6 w-6" />,
      color: '#06b6d4',
      bgColor: 'bg-cyan-50 dark:bg-cyan-950/50',
      format: formatCurrency,
      getValue: (k) => k.totalDeposits,
    },
    {
      label: 'Contrats actifs',
      icon: <FileText className="h-6 w-6" />,
      color: '#3b82f6',
      bgColor: 'bg-blue-50 dark:bg-blue-950/50',
      format: (v) => v.toString(),
      getValue: (k) => k.activeContracts,
    },
    {
      label: "Taux d'occupation",
      icon: <Building2 className="h-6 w-6" />,
      color: '#14b8a6',
      bgColor: 'bg-teal-50 dark:bg-teal-950/50',
      format: formatPercentage,
      getValue: (k) => k.occupancyRate,
    },
    {
      label: 'Locataires',
      icon: <Users className="h-6 w-6" />,
      color: '#6366f1',
      bgColor: 'bg-indigo-50 dark:bg-indigo-950/50',
      format: (v) => v.toString(),
      getValue: (k) => k.totalTenants,
    },
    {
      label: 'Propriétaires',
      icon: <Users className="h-6 w-6" />,
      color: '#f97316',
      bgColor: 'bg-orange-50 dark:bg-orange-950/50',
      format: (v) => v.toString(),
      getValue: (k) => k.totalOwners,
    },
  ];

  const hasNoData =
    kpisData?.revenue === 0 &&
    kpisData?.collectedRents === 0 &&
    kpisData?.activeContracts === 0 &&
    kpisData?.totalTenants === 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Tableau de bord" description="Vue d'ensemble de votre activité">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border p-1 overflow-x-auto shrink-0">
            {DATE_RANGES.map(({ key, label }) => (
              <Button
                key={key}
                variant={dateRange === key ? 'default' : 'ghost'}
                size="sm"
                className="h-8 px-2 text-xs whitespace-nowrap"
                onClick={() => handlePreset(key)}
              >
                {label}
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              <Label className="text-xs text-muted-foreground hidden sm:inline">Du</Label>
              <Input type="date" value={startDateInput} onChange={(e) => { setDateRange('custom'); setStartDateInput(e.target.value); }} className="h-8 w-32 sm:w-36 text-xs" />
            </div>
            <div className="flex items-center gap-1">
              <Label className="text-xs text-muted-foreground hidden sm:inline">Au</Label>
              <Input type="date" value={endDateInput} onChange={(e) => { setDateRange('custom'); setEndDateInput(e.target.value); }} className="h-8 w-32 sm:w-36 text-xs" />
            </div>
          </div>
          <Button variant="outline" size="icon" onClick={handleRetryAll} title="Rafraîchir">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </PageHeader>

      {hasAnyError && !kpisLoading && !revenueLoading && (
        <ErrorState
          message="Une erreur est survenue lors du chargement des données."
          onRetry={handleRetryAll}
        />
      )}

      {!hasAnyError && hasNoData && !kpisLoading && (
        <Card>
          <CardContent className="py-12">
            <EmptyState message="Aucune donnée disponible pour le moment. Commencez par ajouter des biens et des locataires." />
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpisLoading
          ? Array.from({ length: 8 }).map((_, i) => <KpiCardSkeleton key={i} />)
          : kpisData && kpiCards.map((card, i) => (
              <Card key={i}>
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center gap-4">
                    <div
                      className={cn(
                        'flex h-12 w-12 items-center justify-center rounded-lg',
                        card.bgColor,
                      )}
                      style={{ color: card.color }}
                    >
                      {card.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-muted-foreground truncate">
                        {card.label}
                      </p>
                      <p className="text-2xl font-bold tracking-tight" style={{ color: card.color }}>
                        {card.format(card.getValue(kpisData))}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Revenus & Dépenses</CardTitle>
          </CardHeader>
          <CardContent>
            {revenueLoading ? (
              <Skeleton className="h-[300px] w-full rounded-lg" />
            ) : revenueData ? (
              revenueData.revenue.length === 0 ? (
                <EmptyState message="Aucune donnée de revenus pour cette période." />
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart
                    data={revenueData.revenue.map((r, idx) => ({
                      month: r.month,
                      revenus: r.value,
                      depenses: revenueData.expenses[idx]?.value ?? 0,
                    }))}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                    <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="revenus"
                      stroke="#3b82f6"
                      fill="url(#revenueGrad)"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="depenses"
                      stroke="#ef4444"
                      fill="url(#expenseGrad)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )
            ) : (
              <EmptyState message="Impossible de charger les données de revenus." />
            )}
          </CardContent>
        </Card>

        <Card className="col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Revenus par propriétaire</CardTitle>
          </CardHeader>
          <CardContent>
            {ownerRevenueLoading ? (
              <Skeleton className="h-[300px] w-full rounded-lg" />
            ) : ownerRevenue ? (
              ownerRevenue.length === 0 ? (
                <EmptyState message="Aucun propriétaire trouvé." />
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={ownerRevenue} layout="vertical" margin={{ top: 10, right: 10, left: 20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis type="number" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                    <YAxis dataKey="label" type="category" width={120} tick={{ fontSize: 12 }} className="text-muted-foreground" />
                    <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                    <Bar dataKey="revenue" radius={[0, 4, 4, 0]}>
                      {ownerRevenue.map((_, idx) => (
                        <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )
            ) : (
              <EmptyState message="Impossible de charger les revenus par propriétaire." />
            )}
          </CardContent>
        </Card>

        <Card className="col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Revenus par immeuble</CardTitle>
          </CardHeader>
          <CardContent>
            {buildingRevenueLoading ? (
              <Skeleton className="h-[300px] w-full rounded-lg" />
            ) : buildingRevenue ? (
              buildingRevenue.length === 0 ? (
                <EmptyState message="Aucun immeuble trouvé." />
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart
                    data={buildingRevenue}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                    <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                    <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                    <Bar dataKey="revenue" radius={[4, 4, 0, 0]}>
                      {buildingRevenue.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )
            ) : (
              <EmptyState message="Impossible de charger les revenus par immeuble." />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
