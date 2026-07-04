import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { agenciesApi } from '@/services/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/layout/PageHeader';
import { formatCurrency } from '@/lib/utils';
import {
  ArrowLeft,
  Building2,
  Users,
  Home,
  FileText,
  CreditCard,
  ClipboardList,
  Wrench,
  Mail,
  Phone,
  Percent,
  KeyRound,
} from 'lucide-react';

export function AgencyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: agency, isLoading, isError } = useQuery({
    queryKey: ['agency', id],
    queryFn: () => agenciesApi.getById(id!),
    select: (res) => res.data.data,
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="..." />
        <div className="grid grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Card key={i}><CardContent className="pt-6"><Skeleton className="h-20 w-full" /></CardContent></Card>
          ))}
        </div>
      </div>
    );
  }

  if (isError || !agency) {
    return (
      <div className="space-y-6">
        <PageHeader title="Agence introuvable" />
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Building2 className="h-12 w-12 text-muted-foreground/50" />
            <p className="mt-4 text-muted-foreground">Cette agence n'existe pas ou a été supprimée.</p>
            <Button variant="outline" className="mt-4" onClick={() => navigate('/agencies')}>
              <ArrowLeft className="mr-2 h-4 w-4" /> Retour aux agences
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const stats = agency.stats ?? {};
  const count = agency._count ?? {};

  return (
    <div className="space-y-6">
      <PageHeader title={agency.name} description="Détails de l'agence">
        <Button variant="outline" onClick={() => navigate('/agencies')}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Retour
        </Button>
      </PageHeader>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Building2 className="h-5 w-5" /> Informations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Nom</p>
              <p className="font-medium">{agency.name}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Slug</p>
              <p className="font-medium">{agency.slug}</p>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <span>{agency.email}</span>
            </div>
            {agency.phone && (
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <span>{agency.phone}</span>
              </div>
            )}
            <div>
              <p className="text-sm text-muted-foreground">Statut</p>
              <Badge variant={agency.isActive ? 'default' : 'secondary'} className="mt-1">
                {agency.isActive ? 'Actif' : 'Inactif'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <div className="md:col-span-2 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Users className="h-4 w-4" /> Utilisateurs
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{count.users ?? 0}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Home className="h-4 w-4" /> Propriétaires
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{count.owners ?? 0}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Users className="h-4 w-4" /> Locataires
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{count.tenants ?? 0}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Building2 className="h-4 w-4" /> Immeubles
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{count.buildings ?? 0}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Home className="h-4 w-4" /> Biens
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{count.properties ?? 0}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <FileText className="h-4 w-4" /> Contrats
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{count.contracts ?? 0}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <CreditCard className="h-4 w-4" /> Paiements
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{count.payments ?? 0}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Wrench className="h-4 w-4" /> Maintenances
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{count.maintenanceRequests ?? 0}</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <CreditCard className="h-4 w-4" /> Revenus totaux
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-green-600">{formatCurrency(stats.totalRevenue ?? 0)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <ClipboardList className="h-4 w-4" /> Contrats actifs
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{stats.activeContracts ?? 0}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Percent className="h-4 w-4" /> Taux d'occupation
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{stats.occupancyRate ?? 0}%</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {stats.occupiedUnits ?? 0} / {stats.totalUnits ?? 0} unités
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <KeyRound className="h-5 w-5" /> Accès rapide
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => navigate(`/agencies`)}>
                Retour à la liste
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
