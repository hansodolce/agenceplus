import { useQuery } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { tenantsApi, contractsApi } from '@/services/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatCurrency, formatDate, formatDateShort } from '@/lib/utils';
import type { Tenant, Contract, Payment } from '@/types';
import {
  ArrowLeft,
  UserRound,
  Phone,
  Mail,
  MapPin,
  Calendar,
  FileText,
  CreditCard,
  TrendingUp,
  Percent,
  Clock,
  RefreshCw,
  Briefcase,
  Building2,
  AlertTriangle,
  Printer,
} from 'lucide-react';
import { useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import { TenantProfilePrint } from '@/components/print/TenantProfilePrint';

interface TenantStats {
  totalPaid: number;
  totalRentsDue: number;
  totalDue: number;
  balance: number;
  latePaymentsCount: number;
  paymentRate: number;
  averagePaymentTime: number | null;
}

const contractStatusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  ACTIVE: { label: 'Actif', variant: 'default' },
  TERMINATED: { label: 'Résilié', variant: 'destructive' },
  RENEWED: { label: 'Renouvelé', variant: 'secondary' },
  ARCHIVED: { label: 'Archivé', variant: 'outline' },
};

const paymentStatusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  PAID: { label: 'Payé', variant: 'default' },
  PENDING: { label: 'En attente', variant: 'secondary' },
  OVERDUE: { label: 'En retard', variant: 'destructive' },
  PARTIALLY_PAID: { label: 'Partiellement payé', variant: 'outline' },
};

const paymentMethodLabels: Record<string, string> = {
  CASH: 'Espèces',
  MOBILE_MONEY: 'Mobile Money',
  TRANSFER: 'Virement',
  CHECK: 'Chèque',
  OTHER: 'Autre',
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

export function TenantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const {
    data: tenant,
    isLoading: tenantLoading,
    isError: tenantError,
    refetch: refetchTenant,
  } = useQuery({
    queryKey: ['tenant', id],
    queryFn: () => tenantsApi.getById(id!),
    select: (res) => res.data.data as Tenant,
    enabled: !!id,
  });

  const { data: stats } = useQuery({
    queryKey: ['tenant-stats', id],
    queryFn: () => tenantsApi.getStats(id!),
    select: (res) => res.data.data as TenantStats,
    enabled: !!id,
  });

  const { data: contractsData } = useQuery({
    queryKey: ['tenant-contracts', id],
    queryFn: () => contractsApi.list({ tenantId: id! }),
    select: (res) => res.data.data as Contract[],
    enabled: !!id,
  });

  const { data: paymentsData } = useQuery({
    queryKey: ['tenant-payments', id],
    queryFn: () => tenantsApi.getPayments(id!),
    select: (res) => res.data.data as Payment[],
    enabled: !!id,
  });

  const contracts = contractsData ?? [];
  const payments = paymentsData ?? [];

  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Locataire-${tenant?.firstName}-${tenant?.lastName}`,
  });

  if (tenantLoading) return <DetailSkeleton />;

  if (tenantError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Détail du locataire" />
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm text-destructive">
              Une erreur est survenue lors du chargement des données.
            </p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => refetchTenant()}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Réessayer
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!tenant) return null;

  const activeContracts = contracts.filter((c) => c.status === 'ACTIVE');

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${tenant.firstName} ${tenant.lastName}`}
        description={`Locataire · ${tenant.email ?? tenant.phone}`}
      >
        <Button variant="outline" onClick={() => navigate('/tenants')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Retour
        </Button>
        <Button variant="outline" onClick={() => handlePrint()} className="ml-2">
          <Printer className="mr-2 h-4 w-4" />
          Imprimer Dossier
        </Button>
      </PageHeader>
      
      <div className="hidden">
        {tenant && <TenantProfilePrint ref={printRef} tenant={tenant} contracts={contracts} payments={payments} />}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total payé</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">
              {stats?.totalPaid != null ? formatCurrency(stats.totalPaid) : '—'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total dû (Balance)</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-destructive">
              {stats?.balance != null ? formatCurrency(stats.balance) : '—'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Paiements en retard</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-orange-500">{stats?.latePaymentsCount ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Taux de paiement</CardTitle>
            <Percent className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {stats?.paymentRate != null ? `${stats.paymentRate}%` : '—'}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserRound className="h-5 w-5" />
              Informations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground">Prénom</Label>
                <p className="text-sm font-medium">{tenant.firstName}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Nom</Label>
                <p className="text-sm font-medium">{tenant.lastName}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Téléphone</Label>
                <p className="text-sm font-medium flex items-center gap-1">
                  <Phone className="h-3 w-3" />
                  {tenant.phone}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Téléphone secondaire</Label>
                <p className="text-sm font-medium">
                  {tenant.secondaryPhone ? (
                    <span className="flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {tenant.secondaryPhone}
                    </span>
                  ) : (
                    '—'
                  )}
                </p>
              </div>
              {tenant.email && (
                <div>
                  <Label className="text-xs text-muted-foreground">Email</Label>
                  <p className="text-sm font-medium flex items-center gap-1">
                    <Mail className="h-3 w-3" />
                    {tenant.email}
                  </p>
                </div>
              )}
              {tenant.cin && (
                <div>
                  <Label className="text-xs text-muted-foreground">CIN</Label>
                  <p className="text-sm font-medium">{tenant.cin}</p>
                </div>
              )}
              {tenant.address && (
                <div className="col-span-2">
                  <Label className="text-xs text-muted-foreground">Adresse</Label>
                  <p className="text-sm font-medium flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {tenant.address}
                  </p>
                </div>
              )}
              {tenant.profession && (
                <div>
                  <Label className="text-xs text-muted-foreground">Profession</Label>
                  <p className="text-sm font-medium flex items-center gap-1">
                    <Briefcase className="h-3 w-3" />
                    {tenant.profession}
                  </p>
                </div>
              )}
              {tenant.employer && (
                <div>
                  <Label className="text-xs text-muted-foreground">Employeur</Label>
                  <p className="text-sm font-medium flex items-center gap-1">
                    <Building2 className="h-3 w-3" />
                    {tenant.employer}
                  </p>
                </div>
              )}
              <div>
                <Label className="text-xs text-muted-foreground">Statut</Label>
                <div className="mt-1">
                  <Badge variant={tenant.isActive ? 'default' : 'secondary'}>
                    {tenant.isActive ? 'Actif' : 'Inactif'}
                  </Badge>
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Date de création</Label>
                <p className="text-sm font-medium flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {formatDate(tenant.createdAt)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {(tenant.emergencyName || tenant.emergencyPhone) && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Contact d'urgence
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {tenant.emergencyName && (
                <div>
                  <Label className="text-xs text-muted-foreground">Nom</Label>
                  <p className="text-sm font-medium">{tenant.emergencyName}</p>
                </div>
              )}
              {tenant.emergencyPhone && (
                <div>
                  <Label className="text-xs text-muted-foreground">Téléphone</Label>
                  <p className="text-sm font-medium flex items-center gap-1">
                    <Phone className="h-3 w-3" />
                    {tenant.emergencyPhone}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <Tabs defaultValue="contracts" className="w-full">
        <TabsList>
          <TabsTrigger value="contracts" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Contrats
          </TabsTrigger>
          <TabsTrigger value="payments" className="flex items-center gap-2">
            <CreditCard className="h-4 w-4" />
            Paiements
          </TabsTrigger>
          <TabsTrigger value="stats" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Statistiques
          </TabsTrigger>
        </TabsList>

        <TabsContent value="contracts" className="space-y-4">
          <p className="text-sm text-muted-foreground">{contracts.length} contrat(s) dont {activeContracts.length} actif(s)</p>
          {contracts.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Aucun contrat"
              description="Ce locataire n'a aucun contrat."
            />
          ) : (
            <div className="rounded-md border">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Référence</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Bien</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Loyer</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Charges</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Total</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase">Statut</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Échéance</th>
                  </tr>
                </thead>
                <tbody>
                  {contracts.map((contract) => (
                    <tr key={contract.id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="px-4 py-3 text-sm font-medium">{contract.reference}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {contract.property?.name ?? contract.unit?.name ?? '—'}
                        {contract.unit?.building?.name && <span className="text-xs"> ({contract.unit.building.name})</span>}
                      </td>
                      <td className="px-4 py-3 text-sm text-right">{formatCurrency(contract.rentAmount)}</td>
                      <td className="px-4 py-3 text-sm text-right">{formatCurrency(contract.chargesAmount)}</td>
                      <td className="px-4 py-3 text-sm text-right font-medium">{formatCurrency(contract.totalAmount)}</td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant={contractStatusConfig[contract.status]?.variant ?? 'outline'}>
                          {contractStatusConfig[contract.status]?.label ?? contract.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-muted-foreground">
                        {formatDateShort(contract.endDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="payments" className="space-y-4">
          <p className="text-sm text-muted-foreground">{payments.length} paiement(s)</p>
          {payments.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="Aucun paiement"
              description="Ce locataire n'a effectué aucun paiement."
            />
          ) : (
            <div className="rounded-md border">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Référence</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Montant</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Méthode</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Contrat</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase">Statut</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="px-4 py-3 text-sm font-medium">{payment.receiptNumber ?? '—'}</td>
                      <td className="px-4 py-3 text-sm text-right font-medium">{formatCurrency(payment.amount)}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {paymentMethodLabels[payment.method] ?? payment.method}
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{payment.contract.reference}</td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant={paymentStatusConfig[(payment as any).status]?.variant ?? 'outline'}>
                          {paymentStatusConfig[(payment as any).status]?.label ?? (payment as any).status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-muted-foreground">
                        {formatDateShort(payment.paymentDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="stats" className="space-y-4">
          {!stats ? (
            <EmptyState
              icon={TrendingUp}
              title="Aucune statistique"
              description="Les statistiques ne sont pas encore disponibles."
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total payé</CardTitle>
                  <CreditCard className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold text-green-600">{formatCurrency(stats.totalPaid)}</p>
                  {stats.totalDue > 0 && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {((stats.totalPaid / (stats.totalPaid + stats.totalDue)) * 100).toFixed(0)}% du total
                    </p>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total dû</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold text-destructive">{formatCurrency(stats.totalDue)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Paiements en retard</CardTitle>
                  <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold text-orange-500">{stats.latePaymentsCount}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Délai moyen de paiement</CardTitle>
                  <Clock className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">
                    {stats.averagePaymentTime != null ? `${Math.round(stats.averagePaymentTime)} jours` : '—'}
                  </p>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
