import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { contractsApi, paymentsApi, documentsApi } from '@/services/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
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
import { cn, formatCurrency, formatDate, formatDateShort } from '@/lib/utils';
import type { Contract, Payment } from '@/types';
import {
  ArrowLeft,
  Building2,
  Calendar,
  CreditCard,
  FileText,
  Home,
  MapPin,
  Percent,
  Phone,
  RefreshCw,
  UserRound,
  XCircle,
  Archive,
  RotateCcw,
  TrendingUp,
  DollarSign,
  ShieldCheck,
  Printer,
} from 'lucide-react';
import { useState, useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import { SharePdfButton } from '@/components/ui/SharePdfButton';
import { ContractPrint } from '@/components/print/ContractPrint';
import { useAuthStore } from '@/stores/authStore';

interface RentRecord {
  id: string;
  dueDate: string;
  amountDue: number;
  amountPaid: number;
  status: string;
  lateDays: number;
  lateFee: number;
}

interface ContractStats {
  totalRentDue: number;
  totalPaid: number;
  balance: number;
  depositAmount: number;
}

const contractStatusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  ACTIVE: { label: 'Actif', variant: 'default' },
  RENEWED: { label: 'Renouvelé', variant: 'secondary' },
  TERMINATED: { label: 'Résilié', variant: 'destructive' },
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
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Skeleton className="h-48" />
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

export function ContractDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [terminateDialogOpen, setTerminateDialogOpen] = useState(false);
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const user = useAuthStore((state) => state.user);

  const {
    data: contract,
    isLoading: contractLoading,
    isError: contractError,
    refetch: refetchContract,
  } = useQuery({
    queryKey: ['contract', id],
    queryFn: () => contractsApi.getById(id!),
    select: (res) => res.data.data as Contract,
    enabled: !!id,
  });

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Contrat-${contract?.reference || id}`,
  });

  const { data: payments } = useQuery({
    queryKey: ['contract-payments', id],
    queryFn: () => paymentsApi.list({ contractId: id! }),
    select: (res) => res.data.data as Payment[],
    enabled: !!id,
  });

  const { data: documents } = useQuery({
    queryKey: ['contract-documents', id],
    queryFn: () => documentsApi.list({ contractId: id! }),
    select: (res) => res.data.data as { id: string; name: string; type: string; url: string; createdAt: string }[],
    enabled: !!id,
  });

  const terminateMutation = useMutation({
    mutationFn: () => contractsApi.terminate(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract', id] });
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
      toast.success('Contrat résilié avec succès');
      setTerminateDialogOpen(false);
    },
    onError: () => {
      toast.error('Erreur lors de la résiliation du contrat');
    },
  });

  const renewMutation = useMutation({
    mutationFn: () => contractsApi.renew(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract', id] });
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
      toast.success('Contrat renouvelé avec succès');
    },
    onError: () => {
      toast.error('Erreur lors du renouvellement du contrat');
    },
  });

  const archiveMutation = useMutation({
    mutationFn: () => contractsApi.archive(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract', id] });
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
      toast.success('Contrat archivé avec succès');
      setArchiveDialogOpen(false);
    },
    onError: () => {
      toast.error("Erreur lors de l'archivage du contrat");
    },
  });

  const computeRents = (): RentRecord[] => {
    if (!contract) return [];
    const start = new Date(contract.startDate);
    const end = new Date(contract.endDate);
    const records: RentRecord[] = [];
    const current = new Date(start);
    const paymentMap = new Map<string, number>();
    (payments ?? []).forEach((p) => {
      const monthKey = p.paymentDate.substring(0, 7);
      paymentMap.set(monthKey, (paymentMap.get(monthKey) ?? 0) + p.amount);
    });

    while (current <= end) {
      const monthKey = current.toISOString().substring(0, 7);
      const amountPaid = paymentMap.get(monthKey) ?? 0;
      const today = new Date();
      const dueDate = new Date(current.getFullYear(), current.getMonth() + 1, 5);
      const lateDays = today > dueDate ? Math.floor((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24)) : 0;
      const lateFee = lateDays > 0 ? contract.totalAmount * 0.01 * Math.min(lateDays, 30) : 0;
      let status = 'PENDING';
      if (amountPaid >= contract.totalAmount) {
        status = 'PAID';
      } else if (amountPaid > 0) {
        status = 'PARTIALLY_PAID';
      } else if (lateDays > 0) {
        status = 'OVERDUE';
      }

      records.push({
        id: `rent-${monthKey}`,
        dueDate: dueDate.toISOString(),
        amountDue: contract.totalAmount,
        amountPaid,
        status,
        lateDays: lateDays > 0 ? lateDays : 0,
        lateFee,
      });

      current.setMonth(current.getMonth() + 1);
    }
    return records;
  };

  const rents = computeRents();

  const contractStats: ContractStats = {
    totalRentDue: rents.reduce((sum, r) => sum + r.amountDue, 0),
    totalPaid: (payments ?? []).reduce((sum, p) => sum + p.amount, 0),
    balance: rents.reduce((sum, r) => sum + r.amountDue, 0) - (payments ?? []).reduce((sum, p) => sum + p.amount, 0),
    depositAmount: contract?.depositAmount ?? 0,
  };

  if (contractLoading) return <DetailSkeleton />;

  if (contractError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Détail du contrat" />
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm text-destructive">
              Une erreur est survenue lors du chargement des données.
            </p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => refetchContract()}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Réessayer
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!contract) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={contract.reference}
        description={
          <span className="flex items-center gap-2">
            {contract.tenant.firstName} {contract.tenant.lastName}
            <Badge variant={contractStatusConfig[contract.status]?.variant ?? 'outline'}>
              {contractStatusConfig[contract.status]?.label ?? contract.status}
            </Badge>
          </span>
        }
      >
        <Button variant="outline" onClick={() => navigate('/contracts')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Retour
        </Button>
        <Button variant="outline" onClick={() => handlePrint()} className="ml-2">
          <Printer className="mr-2 h-4 w-4" />
          Imprimer Contrat
        </Button>
        {contract && (
          <SharePdfButton filename={`contrat-${contract.reference}`}>
            <ContractPrint contract={contract} agency={user?.agency} />
          </SharePdfButton>
        )}
      </PageHeader>
      
      <div className="hidden">
        <ContractPrint ref={printRef} contract={contract} agency={user?.agency} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total loyers</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(contractStats.totalRentDue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total payé</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">{formatCurrency(contractStats.totalPaid)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Solde</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p
              className={cn(
                'text-2xl font-bold',
                contractStats.balance <= 0 ? 'text-green-600' : 'text-destructive',
              )}
            >
              {formatCurrency(contractStats.balance)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Dépôt de garantie</CardTitle>
            <ShieldCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(contractStats.depositAmount)}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Informations du contrat
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground">Référence</Label>
                <p className="text-sm font-medium">{contract.reference}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Statut</Label>
                <div className="mt-1">
                  <Badge variant={contractStatusConfig[contract.status]?.variant ?? 'outline'}>
                    {contractStatusConfig[contract.status]?.label ?? contract.status}
                  </Badge>
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Date de début</Label>
                <p className="text-sm font-medium flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {formatDate(contract.startDate)}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Date de fin</Label>
                <p className="text-sm font-medium flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {formatDate(contract.endDate)}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Loyer mensuel</Label>
                <p className="text-sm font-medium">{formatCurrency(contract.rentAmount)}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Charges</Label>
                <p className="text-sm font-medium">{formatCurrency(contract.chargesAmount)}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Total par mois</Label>
                <p className="text-sm font-medium">{formatCurrency(contract.totalAmount)}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Dépôt de garantie</Label>
                <p className="text-sm font-medium">{formatCurrency(contract.depositAmount)}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Commission</Label>
                <p className="text-sm font-medium flex items-center gap-1">
                  <Percent className="h-3 w-3" />
                  {contract.commissionPercent ?? 0}%
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Date de création</Label>
                <p className="text-sm font-medium flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {formatDate(contract.createdAt)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <UserRound className="h-4 w-4" />
                Locataire
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label className="text-xs text-muted-foreground">Nom</Label>
                <button
                  type="button"
                  className="text-sm font-medium text-primary hover:underline"
                  onClick={() => navigate(`/tenants/${contract.tenant.id}`)}
                >
                  {contract.tenant.firstName} {contract.tenant.lastName}
                </button>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Téléphone</Label>
                <p className="text-sm font-medium flex items-center gap-1">
                  <Phone className="h-3 w-3" />
                  {contract.tenant.phone}
                </p>
              </div>
              {contract._count && (
                <>
                  <div>
                    <Label className="text-xs text-muted-foreground">Contrats</Label>
                    <p className="text-sm font-medium">{(contract._count as any).contracts ?? (contract._count as any).rents ?? 0}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Paiements</Label>
                    <p className="text-sm font-medium">{contract._count.payments ?? 0}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {(contract.property || contract.unit) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  {contract.property ? <Home className="h-4 w-4" /> : <Building2 className="h-4 w-4" />}
                  {contract.property ? 'Bien' : 'Unité'}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Nom</Label>
                  <p className="text-sm font-medium">
                    {contract.property?.name ?? contract.unit?.name ?? '—'}
                  </p>
                </div>
                {contract.unit?.building?.name && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Immeuble</Label>
                    <p className="text-sm font-medium">{contract.unit.building.name}</p>
                  </div>
                )}
                {(contract.unit as any)?.floor?.name && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Étage</Label>
                    <p className="text-sm font-medium">{(contract.unit as any).floor.name}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {contract.owner && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <UserRound className="h-4 w-4" />
                  Propriétaire
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Nom</Label>
                  <button
                    type="button"
                    className="text-sm font-medium text-primary hover:underline"
                    onClick={() => navigate(`/owners/${contract.owner!.id}`)}
                  >
                    {contract.owner.firstName} {contract.owner.lastName}
                  </button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {contract.status === 'ACTIVE' && (
          <>
            <Button
              variant="outline"
              onClick={() => setTerminateDialogOpen(true)}
              disabled={terminateMutation.isPending}
            >
              <XCircle className="mr-2 h-4 w-4" />
              Résilier
            </Button>
            <Button
              variant="outline"
              onClick={() => renewMutation.mutate()}
              disabled={renewMutation.isPending}
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Renouveler
            </Button>
          </>
        )}
        {contract.status === 'TERMINATED' && (
          <Button
            variant="outline"
            onClick={() => setArchiveDialogOpen(true)}
            disabled={archiveMutation.isPending}
          >
            <Archive className="mr-2 h-4 w-4" />
            Archiver
          </Button>
        )}
      </div>

      <Tabs defaultValue="rents" className="w-full">
        <TabsList>
          <TabsTrigger value="rents" className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Loyers
          </TabsTrigger>
          <TabsTrigger value="payments" className="flex items-center gap-2">
            <CreditCard className="h-4 w-4" />
            Paiements
          </TabsTrigger>
          <TabsTrigger value="documents" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Documents
          </TabsTrigger>
        </TabsList>

        <TabsContent value="rents" className="space-y-4">
          <p className="text-sm text-muted-foreground">{rents.length} échéance(s)</p>
          {rents.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="Aucun loyer"
              description="Aucune échéance de loyer trouvée."
            />
          ) : (
            <div className="rounded-md border">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Échéance</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Montant dû</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Payé</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase">Statut</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Retard (jours)</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Pénalité</th>
                  </tr>
                </thead>
                <tbody>
                  {rents.map((rent) => (
                    <tr key={rent.id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="px-4 py-3 text-sm">{formatDateShort(rent.dueDate)}</td>
                      <td className="px-4 py-3 text-sm text-right">{formatCurrency(rent.amountDue)}</td>
                      <td className="px-4 py-3 text-sm text-right">{formatCurrency(rent.amountPaid)}</td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant={paymentStatusConfig[rent.status]?.variant ?? 'outline'}>
                          {paymentStatusConfig[rent.status]?.label ?? rent.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-muted-foreground">
                        {rent.lateDays > 0 ? rent.lateDays : '—'}
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-muted-foreground">
                        {rent.lateFee > 0 ? formatCurrency(rent.lateFee) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="payments" className="space-y-4">
          <p className="text-sm text-muted-foreground">{(payments ?? []).length} paiement(s)</p>
          {!payments || payments.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="Aucun paiement"
              description="Aucun paiement enregistré pour ce contrat."
            />
          ) : (
            <div className="rounded-md border">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Reçu</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Montant</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Méthode</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Référence</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Frais</th>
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
                      <td className="px-4 py-3 text-sm text-muted-foreground">{payment.reference ?? '—'}</td>
                      <td className="px-4 py-3 text-sm text-right text-muted-foreground">
                        {payment.fees > 0 ? formatCurrency(payment.fees) : '—'}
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

        <TabsContent value="documents" className="space-y-4">
          <p className="text-sm text-muted-foreground">{(documents ?? []).length} document(s)</p>
          {!documents || documents.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Aucun document"
              description="Aucun document attaché à ce contrat."
            />
          ) : (
            <div className="rounded-md border">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Nom</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Type</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr key={doc.id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="px-4 py-3 text-sm font-medium">
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          {doc.name}
                        </a>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{doc.type}</td>
                      <td className="px-4 py-3 text-sm text-right text-muted-foreground">
                        {formatDateShort(doc.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <AlertDialog open={terminateDialogOpen} onOpenChange={setTerminateDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Résilier le contrat</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir résilier le contrat {contract.reference} ?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => terminateMutation.mutate()}
              disabled={terminateMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {terminateMutation.isPending ? 'Résiliation...' : 'Résilier'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={archiveDialogOpen} onOpenChange={setArchiveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archiver le contrat</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir archiver le contrat {contract.reference} ? Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => archiveMutation.mutate()}
              disabled={archiveMutation.isPending}
            >
              {archiveMutation.isPending ? 'Archivage...' : 'Archiver'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
