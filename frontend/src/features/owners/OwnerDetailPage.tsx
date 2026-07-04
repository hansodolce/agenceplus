import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { ownersApi, buildingsApi, propertiesApi, contractsApi, settlementsApi } from '@/services/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatCurrency, formatDate } from '@/lib/utils';
import type { Owner, Property, Contract } from '@/types';
import {
  ArrowLeft,
  Building2,
  Home,
  FileText,
  Wallet,
  Phone,
  Mail,
  MapPin,
  Calendar,
  CreditCard,
  User,
  TrendingUp,
  RefreshCw,
  Printer,
} from 'lucide-react';
import { useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import { OwnerStatementPrint } from '@/components/print/OwnerStatementPrint';
import { useAuthStore } from '@/stores/authStore';

interface OwnerStats {
  totalProperties: number;
  totalBuildings: number;
  totalContracts: number;
  totalRevenue: number;
  totalRents: number;
  totalCommissions: number;
  netAmount: number;
}

interface Settlement {
  id: string;
  amount: number;
  netAmount: number;
  reference?: string;
  settlementDate: string;
  status: string;
  periodEnd: string;
  contract: { id: string; reference: string };
}

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  ACTIVE: { label: 'Actif', variant: 'default' },
  TERMINATED: { label: 'Résilié', variant: 'destructive' },
  RENEWED: { label: 'Renouvelé', variant: 'secondary' },
  ARCHIVED: { label: 'Archivé', variant: 'outline' },
};

const propertyStatusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  ACTIVE: { label: 'Actif', variant: 'default' },
  INACTIVE: { label: 'Inactif', variant: 'secondary' },
  RENTED: { label: 'Loué', variant: 'default' },
  VACANT: { label: 'Vacant', variant: 'outline' },
};

const settlementStatusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  PAID: { label: 'Payé', variant: 'default' },
  PENDING: { label: 'En attente', variant: 'secondary' },
  CANCELLED: { label: 'Annulé', variant: 'destructive' },
};

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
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

export function OwnerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const now = new Date();
  const [startDate, setStartDate] = useState(() => {
    const d = new Date(now.getFullYear(), now.getMonth(), 1);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => {
    const d = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return d.toISOString().split('T')[0];
  });

  const dateParams = {
    startDate: new Date(startDate).toISOString(),
    endDate: new Date(endDate + 'T23:59:59').toISOString(),
  };
  const user = useAuthStore((state) => state.user);

  const {
    data: owner,
    isLoading: ownerLoading,
    isError: ownerError,
    refetch: refetchOwner,
  } = useQuery({
    queryKey: ['owner', id],
    queryFn: () => ownersApi.getById(id!),
    select: (res) => res.data.data as Owner,
    enabled: !!id,
  });

  const { data: stats } = useQuery({
    queryKey: ['owner-stats', id, startDate, endDate],
    queryFn: () => ownersApi.getStats(id!, dateParams),
    select: (res) => {
      const d = res.data.data;
      return {
        totalProperties: d.totalProperties || 0,
        totalBuildings: d.totalBuildings || 0,
        totalContracts: d.totalContracts || 0,
        totalRevenue: d.totalNetSettled || d.totalPaymentsReceived || 0,
        totalRents: d.totalSettledRents || 0,
        totalCommissions: d.totalSettledCommission || 0,
        netAmount: d.totalNetSettled || 0,
      } as OwnerStats;
    },
    enabled: !!id,
  });

  const { data: propertiesData } = useQuery({
    queryKey: ['owner-properties', id],
    queryFn: () => propertiesApi.list({ ownerId: id! }),
    select: (res) => res.data.data as Property[],
    enabled: !!id,
  });

  const { data: buildingsData } = useQuery({
    queryKey: ['owner-buildings', id],
    queryFn: () => buildingsApi.list({ ownerId: id! }),
    select: (res) => res.data.data as any[],
    enabled: !!id,
  });

  const { data: contractsData } = useQuery({
    queryKey: ['owner-contracts', id],
    queryFn: () => contractsApi.list({ ownerId: id! }),
    select: (res) => res.data.data as Contract[],
    enabled: !!id,
  });

  const { data: settlementsData } = useQuery({
    queryKey: ['owner-settlements', id],
    queryFn: () => settlementsApi.list({ ownerId: id! }),
    select: (res) => res.data.data as Settlement[],
    enabled: !!id,
  });

  const properties = propertiesData ?? [];
  const buildings = buildingsData ?? [];
  const contracts = contractsData ?? [];
  const settlements = settlementsData ?? [];

  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Proprietaire-${owner?.firstName}-${owner?.lastName}`,
  });

  if (ownerLoading) return <DetailSkeleton />;

  if (ownerError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Détail du propriétaire" />
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm text-destructive">
              Une erreur est survenue lors du chargement des données.
            </p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => refetchOwner()}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Réessayer
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!owner) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${owner.firstName} ${owner.lastName}`}
        description={`Propriétaire · ${owner.email ?? owner.phone}`}
      >
        <Button variant="outline" onClick={() => navigate('/owners')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Retour
        </Button>
        <Button variant="outline" onClick={() => handlePrint()} className="ml-2">
          <Printer className="mr-2 h-4 w-4" />
          Imprimer Dossier
        </Button>
      </PageHeader>
      
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Label className="text-sm whitespace-nowrap">Période</Label>
          <Input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-[140px]"
          />
          <span className="text-muted-foreground">—</span>
          <Input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-[140px]"
          />
        </div>
      </div>

      <div className="hidden">
        {owner && (
          <OwnerStatementPrint
            ref={printRef}
            owner={owner}
            properties={properties}
            buildings={buildings}
            activeContracts={contracts.filter(c => c.status === 'ACTIVE')}
            stats={stats}
            startDate={startDate}
            endDate={endDate}
            agency={user?.agency}
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Biens</CardTitle>
            <Home className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{stats?.totalProperties ?? properties.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Immeubles</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{stats?.totalBuildings ?? buildings.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Contrats</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{stats?.totalContracts ?? contracts.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Revenus totaux</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">
              {stats?.totalRevenue != null ? formatCurrency(stats.totalRevenue) : '—'}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Informations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground">Prénom</Label>
                <p className="text-sm font-medium">{owner.firstName}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Nom</Label>
                <p className="text-sm font-medium">{owner.lastName}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Téléphone</Label>
                <p className="text-sm font-medium flex items-center gap-1">
                  <Phone className="h-3 w-3" />
                  {owner.phone}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Téléphone secondaire</Label>
                <p className="text-sm font-medium">
                  {owner.secondaryPhone ? (
                    <span className="flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {owner.secondaryPhone}
                    </span>
                  ) : (
                    '—'
                  )}
                </p>
              </div>
              {owner.email && (
                <div>
                  <Label className="text-xs text-muted-foreground">Email</Label>
                  <p className="text-sm font-medium flex items-center gap-1">
                    <Mail className="h-3 w-3" />
                    {owner.email}
                  </p>
                </div>
              )}
              {owner.cin && (
                <div>
                  <Label className="text-xs text-muted-foreground">CIN</Label>
                  <p className="text-sm font-medium">{owner.cin}</p>
                </div>
              )}
              {owner.address && (
                <div className="col-span-2">
                  <Label className="text-xs text-muted-foreground">Adresse</Label>
                  <p className="text-sm font-medium flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {owner.address}
                  </p>
                </div>
              )}
              <div>
                <Label className="text-xs text-muted-foreground">Statut</Label>
                <div className="mt-1">
                  <Badge variant={owner.isActive ? 'default' : 'secondary'}>
                    {owner.isActive ? 'Actif' : 'Inactif'}
                  </Badge>
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Date de création</Label>
                <p className="text-sm font-medium flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {formatDate(owner.createdAt)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Informations bancaires
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground">Banque</Label>
              <p className="text-sm font-medium">—</p>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Compte bancaire</Label>
              <p className="text-sm font-medium">—</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="properties" className="w-full">
        <TabsList>
          <TabsTrigger value="properties" className="flex items-center gap-2">
            <Home className="h-4 w-4" />
            Biens
          </TabsTrigger>
          <TabsTrigger value="buildings" className="flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            Immeubles
          </TabsTrigger>
          <TabsTrigger value="contracts" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Contrats
          </TabsTrigger>
          <TabsTrigger value="settlements" className="flex items-center gap-2">
            <Wallet className="h-4 w-4" />
            Reversements
          </TabsTrigger>
        </TabsList>

        <TabsContent value="properties" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{properties.length} bien(s)</p>
          </div>
          {properties.length === 0 ? (
            <EmptyState
              icon={Home}
              title="Aucun bien"
              description="Ce propriétaire ne possède aucun bien."
            />
          ) : (
            <div className="rounded-md border">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Nom</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Type</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Adresse</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Loyer</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {properties.map((property) => (
                    <tr key={property.id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="px-4 py-3 text-sm font-medium">{property.name}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{property.type}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground max-w-[200px] truncate">{property.address}</td>
                      <td className="px-4 py-3 text-sm text-right font-medium">
                        {property.totalRent ? formatCurrency(property.totalRent) : '—'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant={propertyStatusConfig[property.status]?.variant ?? 'outline'}>
                          {propertyStatusConfig[property.status]?.label ?? property.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="buildings" className="space-y-4">
          <p className="text-sm text-muted-foreground">{buildings.length} immeuble(s)</p>
          {buildings.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="Aucun immeuble"
              description="Ce propriétaire ne possède aucun immeuble."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {buildings.map((building) => (
                <Card key={building.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                          <Building2 className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{building.name}</p>
                          <p className="text-xs text-muted-foreground">{building.address}</p>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
                      <span>{building.totalUnits} unité(s)</span>
                      <span>{building.totalFloors} étage(s)</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="contracts" className="space-y-4">
          <p className="text-sm text-muted-foreground">{contracts.length} contrat(s)</p>
          {contracts.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Aucun contrat"
              description="Ce propriétaire n'a aucun contrat."
            />
          ) : (
            <div className="rounded-md border">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Référence</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Locataire</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Bien</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Montant</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase">Statut</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Dates</th>
                  </tr>
                </thead>
                <tbody>
                  {contracts.map((contract) => (
                    <tr key={contract.id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="px-4 py-3 text-sm font-medium">{contract.reference}</td>
                      <td className="px-4 py-3 text-sm">{contract.tenant.firstName} {contract.tenant.lastName}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{contract.property?.name ?? contract.unit?.name ?? '—'}</td>
                      <td className="px-4 py-3 text-sm text-right font-medium">{formatCurrency(contract.totalAmount)}</td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant={statusConfig[contract.status]?.variant ?? 'outline'}>
                          {statusConfig[contract.status]?.label ?? contract.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-muted-foreground">
                        <div>{formatDate(contract.startDate)}</div>
                        <div className="text-xs">{formatDate(contract.endDate)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="settlements" className="space-y-4">
          <p className="text-sm text-muted-foreground">{settlements.length} reversement(s)</p>
          {settlements.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="Aucun reversement"
              description="Ce propriétaire n'a pas encore reçu de reversements."
            />
          ) : (
            <div className="rounded-md border">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Référence</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Montant Net</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase">Statut</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Période</th>
                  </tr>
                </thead>
                <tbody>
                  {settlements.map((settlement) => (
                    <tr key={settlement.id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="px-4 py-3 text-sm font-medium">{settlement.id.slice(0, 8)}</td>
                      <td className="px-4 py-3 text-sm text-right font-medium">{formatCurrency(settlement.netAmount)}</td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant={settlementStatusConfig[settlement.status?.toUpperCase()]?.variant ?? 'outline'}>
                          {settlementStatusConfig[settlement.status?.toUpperCase()]?.label ?? settlement.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-muted-foreground">
                        {formatDate(settlement.periodEnd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
