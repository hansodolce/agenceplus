import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useReactToPrint } from 'react-to-print';
import { Printer, FileBarChart, TrendingUp, Building2, Users, DollarSign } from 'lucide-react';
import { reportsApi, ownersApi, buildingsApi } from '@/services/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCurrency } from '@/lib/utils';
import type { Building, Owner } from '@/types';
import { useAuthStore } from '@/stores/authStore';
import { ReportsPrintSheet } from '@/components/print/ReportsPrintSheet';

type ReportTab = 'financial' | 'occupancy' | 'commissions' | 'owner' | 'building';

const today = new Date();
const defaultStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);
const defaultEnd = today.toISOString().slice(0, 10);

function MetricCard({ title, value, icon }: { title: string; value: string; icon: ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}

function FinancialPanel({ startDate, endDate }: { startDate: string; endDate: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['report-financial', startDate, endDate],
    queryFn: () => reportsApi.getFinancial({ startDate, endDate }),
    select: (res) => res.data.data,
    enabled: Boolean(startDate && endDate),
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (isError) return <div className="text-sm text-destructive">Impossible de charger le rapport financier.</div>;
  if (!data) return <div className="text-sm text-muted-foreground">Aucune donnée disponible pour cette période.</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Revenus" value={formatCurrency(data.summary?.totalIncome ?? 0)} icon={<DollarSign className="h-4 w-4" />} />
        <MetricCard title="Dépenses" value={formatCurrency(data.summary?.totalExpenses ?? 0)} icon={<TrendingUp className="h-4 w-4" />} />
        <MetricCard title="Commissions" value={formatCurrency(data.summary?.totalCommissions ?? 0)} icon={<FileBarChart className="h-4 w-4" />} />
        <MetricCard title="Net" value={formatCurrency(data.summary?.netIncome ?? 0)} icon={<Users className="h-4 w-4" />} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dépenses par catégorie</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Catégorie</TableHead>
                <TableHead className="text-right">Montant</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data.expensesByCategory ?? []).map((row: { category: string; amount: number }) => (
                <TableRow key={row.category}>
                  <TableCell><Badge variant="outline">{row.category}</Badge></TableCell>
                  <TableCell className="text-right">{formatCurrency(row.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function OccupancyPanel({ startDate, endDate }: { startDate: string; endDate: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['report-occupancy', startDate, endDate],
    queryFn: () => reportsApi.getOccupancy({ startDate, endDate }),
    select: (res) => res.data.data,
    enabled: Boolean(startDate && endDate),
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (isError) return <div className="text-sm text-destructive">Impossible de charger le rapport d occupation.</div>;
  if (!data) return <div className="text-sm text-muted-foreground">Aucune donnée disponible pour cette période.</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <MetricCard title="Taux d'occupation" value={`${data.summary?.occupancyRate ?? 0}%`} icon={<Building2 className="h-4 w-4" />} />
        <MetricCard title="Biens occupés" value={String(data.summary?.occupiedUnits ?? 0)} icon={<Users className="h-4 w-4" />} />
        <MetricCard title="Biens vacants" value={String(data.summary?.availableUnits ?? 0)} icon={<TrendingUp className="h-4 w-4" />} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Biens occupés</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Immeuble</TableHead>
                <TableHead>Unité</TableHead>
                <TableHead>Locataire</TableHead>
                <TableHead>Contrat</TableHead>
                <TableHead className="text-right">Loyer</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data.occupiedUnitsDetail ?? []).map((unit: any) => (
                <TableRow key={unit.id}>
                  <TableCell>{unit.building?.name ?? '—'}</TableCell>
                  <TableCell>{unit.name} <span className="text-muted-foreground">({unit.type})</span></TableCell>
                  <TableCell>{unit.tenant ? `${unit.tenant.firstName} ${unit.tenant.lastName}` : '—'}</TableCell>
                  <TableCell>{unit.contractReference ?? '—'}</TableCell>
                  <TableCell className="text-right">{formatCurrency(unit.rentAmount ?? 0)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function CommissionsPanel({ startDate, endDate }: { startDate: string; endDate: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['report-commissions', startDate, endDate],
    queryFn: () => reportsApi.getCommissions({ startDate, endDate }),
    select: (res) => res.data.data,
    enabled: Boolean(startDate && endDate),
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (isError) return <div className="text-sm text-destructive">Impossible de charger le rapport des commissions.</div>;
  if (!data) return <div className="text-sm text-muted-foreground">Aucune donnée disponible pour cette période.</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <MetricCard title="Gestion" value={formatCurrency(data.byType?.find((t: any) => String(t.type).toUpperCase() === 'MANAGEMENT')?.amount ?? 0)} icon={<DollarSign className="h-4 w-4" />} />
        <MetricCard title="Location" value={formatCurrency(data.byType?.find((t: any) => String(t.type).toUpperCase() === 'LOCATION')?.amount ?? 0)} icon={<TrendingUp className="h-4 w-4" />} />
        <MetricCard title="Total" value={formatCurrency(data.summary?.totalCommissions ?? 0)} icon={<FileBarChart className="h-4 w-4" />} />
      </div>
    </div>
  );
}

function OwnerPanel({ startDate, endDate, ownerId }: { startDate: string; endDate: string; ownerId: string }) {

  const { data, isLoading, isError } = useQuery({
    queryKey: ['report-owner', ownerId, startDate, endDate],
    queryFn: () => reportsApi.getOwner(ownerId, { startDate, endDate }),
    select: (res) => res.data.data,
    enabled: Boolean(ownerId && startDate && endDate),
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (isError) return <div className="text-sm text-destructive">Impossible de charger le rapport propriétaire.</div>;
  if (!data) return <div className="text-sm text-muted-foreground">Choisis un propriétaire pour afficher le rapport.</div>;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <MetricCard title="Loyers perçus" value={formatCurrency(data.summary?.totalIncome ?? 0)} icon={<DollarSign className="h-4 w-4" />} />
      <MetricCard title="Commissions" value={formatCurrency(data.summary?.totalCommission ?? 0)} icon={<TrendingUp className="h-4 w-4" />} />
      <MetricCard title="Net versé" value={formatCurrency(data.summary?.netAmount ?? 0)} icon={<Users className="h-4 w-4" />} />
      <MetricCard title="Contrats" value={String(data.summary?.transactionCount ?? 0)} icon={<Building2 className="h-4 w-4" />} />
    </div>
  );
}

function BuildingPanel({ startDate, endDate, buildingId }: { startDate: string; endDate: string; buildingId: string }) {

  const { data, isLoading, isError } = useQuery({
    queryKey: ['report-building', buildingId, startDate, endDate],
    queryFn: () => reportsApi.getBuilding(buildingId, { startDate, endDate }),
    select: (res) => res.data.data,
    enabled: Boolean(buildingId && startDate && endDate),
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (isError) return <div className="text-sm text-destructive">Impossible de charger le rapport immeuble.</div>;
  if (!data) return <div className="text-sm text-muted-foreground">Choisis un immeuble pour afficher le rapport.</div>;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <MetricCard title="Revenus" value={formatCurrency(data.summary?.totalRevenue ?? 0)} icon={<DollarSign className="h-4 w-4" />} />
      <MetricCard title="Occupation" value={`${data.summary?.occupancyRate ?? 0}%`} icon={<Building2 className="h-4 w-4" />} />
      <MetricCard title="Unités" value={String(data.summary?.totalUnits ?? 0)} icon={<Users className="h-4 w-4" />} />
    </div>
  );
}

export function ReportsPage() {
  const [activeTab, setActiveTab] = useState<ReportTab>('financial');
  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const printRef = useRef<HTMLDivElement>(null);
  const agency = useAuthStore((state) => state.user?.agency ?? null);

  const [ownerId, setOwnerId] = useState('');
  const [buildingId, setBuildingId] = useState('');

  const { data: financialData } = useQuery({
    queryKey: ['report-financial', startDate, endDate],
    queryFn: () => reportsApi.getFinancial({ startDate, endDate }),
    select: (res) => res.data.data,
    enabled: Boolean(startDate && endDate),
  });

  const { data: occupancyData } = useQuery({
    queryKey: ['report-occupancy', startDate, endDate],
    queryFn: () => reportsApi.getOccupancy({ startDate, endDate }),
    select: (res) => res.data.data,
    enabled: Boolean(startDate && endDate),
  });

  const { data: commissionsData } = useQuery({
    queryKey: ['report-commissions', startDate, endDate],
    queryFn: () => reportsApi.getCommissions({ startDate, endDate }),
    select: (res) => res.data.data,
    enabled: Boolean(startDate && endDate),
  });

  const { data: owners } = useQuery({
    queryKey: ['reports-owners'],
    queryFn: () => ownersApi.list({ limit: '100' }),
    select: (res) => res.data.data as Owner[],
  });

  const { data: ownerData } = useQuery({
    queryKey: ['report-owner', ownerId, startDate, endDate],
    queryFn: () => reportsApi.getOwner(ownerId, { startDate, endDate }),
    select: (res) => res.data.data,
    enabled: Boolean(ownerId && startDate && endDate),
  });

  const { data: buildings } = useQuery({
    queryKey: ['reports-buildings'],
    queryFn: () => buildingsApi.list({ limit: '100' }),
    select: (res) => res.data.data as Building[],
  });

  const { data: buildingData } = useQuery({
    queryKey: ['report-building', buildingId, startDate, endDate],
    queryFn: () => reportsApi.getBuilding(buildingId, { startDate, endDate }),
    select: (res) => res.data.data,
    enabled: Boolean(buildingId && startDate && endDate),
  });

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: 'Rapports-Agence',
  });

  const activeContent = useMemo(() => {
    switch (activeTab) {
      case 'financial':
        return <FinancialPanel startDate={startDate} endDate={endDate} />;
      case 'occupancy':
        return <OccupancyPanel startDate={startDate} endDate={endDate} />;
      case 'commissions':
        return <CommissionsPanel startDate={startDate} endDate={endDate} />;
      case 'owner':
        return <OwnerPanel startDate={startDate} endDate={endDate} ownerId={ownerId} />;
      case 'building':
        return <BuildingPanel startDate={startDate} endDate={endDate} buildingId={buildingId} />;
    }
  }, [activeTab, startDate, endDate, ownerId, buildingId]);

  return (
    <div className="space-y-6">
      <PageHeader title="Rapports" description="Consulte les rapports filtrés en temps réel">
        <Button variant="outline" onClick={() => handlePrint()} className="no-print">
          <Printer className="mr-2 h-4 w-4" />
          Imprimer
        </Button>
      </PageHeader>

      <div className="flex flex-wrap items-end gap-4 no-print">
        <div className="space-y-1">
          <Label className="text-xs">Du</Label>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Au</Label>
          <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
        {activeTab === 'owner' && (
          <div className="space-y-1">
            <Label className="text-xs">Propriétaire</Label>
            <Select value={ownerId} onValueChange={setOwnerId}>
              <SelectTrigger className="w-[260px]"><SelectValue placeholder="Sélectionner" /></SelectTrigger>
              <SelectContent>
                {(owners ?? []).map((o) => <SelectItem key={o.id} value={o.id}>{o.firstName} {o.lastName}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
        {activeTab === 'building' && (
          <div className="space-y-1">
            <Label className="text-xs">Immeuble</Label>
            <Select value={buildingId} onValueChange={setBuildingId}>
              <SelectTrigger className="w-[260px]"><SelectValue placeholder="Sélectionner" /></SelectTrigger>
              <SelectContent>
                {(buildings ?? []).map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="no-print">
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as ReportTab)}>
          <TabsList className="no-print">
            <TabsTrigger value="financial">Financier</TabsTrigger>
            <TabsTrigger value="occupancy">Occupation</TabsTrigger>
            <TabsTrigger value="commissions">Commissions</TabsTrigger>
            <TabsTrigger value="owner">Propriétaire</TabsTrigger>
            <TabsTrigger value="building">Immeuble</TabsTrigger>
          </TabsList>

          <div className="mt-6">{activeContent}</div>
        </Tabs>
      </div>

      <div className="hidden print:block">
        <ReportsPrintSheet
          ref={printRef}
          activeTab={activeTab}
          agency={agency}
          startDate={startDate}
          endDate={endDate}
          financial={financialData}
          occupancy={occupancyData}
          commissions={commissionsData}
          owner={ownerData}
          building={buildingData}
        />
      </div>
    </div>
  );
}
