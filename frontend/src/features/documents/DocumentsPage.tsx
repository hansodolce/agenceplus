import { useState, useCallback, useRef, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { documentsApi, ownersApi, tenantsApi, propertiesApi, buildingsApi, contractsApi, paymentsApi } from '@/services/api';
import { DataTable } from '@/components/ui/data-table';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate, formatCurrency } from '@/lib/utils';
import { useReactToPrint } from 'react-to-print';
import { useAuthStore } from '@/stores/authStore';
import { ContractPrint } from '@/components/print/ContractPrint';
import { RentCertificatePrint } from '@/components/print/RentCertificatePrint';
import { NoticePrint } from '@/components/print/NoticePrint';
import { BuildingPrint } from '@/components/print/BuildingPrint';
import { PropertyPrint } from '@/components/print/PropertyPrint';
import { TenantProfilePrint } from '@/components/print/TenantProfilePrint';
import { OwnerStatementPrint } from '@/components/print/OwnerStatementPrint';
import type { Owner, Tenant, Property, Contract, Building, Unit, Payment } from '@/types';
import {
  Plus,
  Search,
  Trash2,
  RefreshCw,
  FileText,
  Download,
  Eye,
  Printer,
  ScrollText,
  AlertTriangle,
  FileCheck,
  FileSignature,
  User,
  Building2,
  Home,
  Wallet,
} from 'lucide-react';

interface Document {
  id: string;
  name: string;
  type: string;
  folder: string;
  fileUrl: string;
  fileSize: number;
  relatedEntityType?: string;
  relatedEntityId?: string;
  relatedEntity?: { name: string };
  createdAt: string;
}

const documentSchema = z.object({
  name: z.string().min(1, 'Le nom est requis'),
  type: z.string().min(1, 'Le type est requis'),
  folder: z.string().min(1, 'Le dossier est requis'),
  relatedEntityType: z.string().optional(),
  relatedEntityId: z.string().optional(),
  file: z.instanceof(FileList).optional(),
});

type DocumentFormData = z.infer<typeof documentSchema>;

const typeOptions = [
  { value: 'CONTRACT', label: 'Contrat' },
  { value: 'INVOICE', label: 'Facture' },
  { value: 'RECEIPT', label: 'Reçu' },
  { value: 'IDENTITY', label: "Pièce d'identité" },
  { value: 'CERTIFICATE', label: 'Certificat' },
  { value: 'PHOTO', label: 'Photo' },
  { value: 'REPORT', label: 'Rapport' },
  { value: 'OTHER', label: 'Autre' },
];

const folderOptions = [
  { value: 'TENANTS', label: 'Locataires' },
  { value: 'OWNERS', label: 'Propriétaires' },
  { value: 'PROPERTIES', label: 'Biens' },
  { value: 'CONTRACTS', label: 'Contrats' },
  { value: 'BUILDINGS', label: 'Immeubles' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
  { value: 'LEGAL', label: 'Juridique' },
  { value: 'FINANCIAL', label: 'Financier' },
  { value: 'OTHER', label: 'Autre' },
];

const entityTypeOptions = [
  { value: 'tenant', label: 'Locataire' },
  { value: 'owner', label: 'Propriétaire' },
  { value: 'property', label: 'Bien' },
  { value: 'contract', label: 'Contrat' },
  { value: 'building', label: 'Immeuble' },
];

const typeConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  CONTRACT: { label: 'Contrat', variant: 'default' },
  INVOICE: { label: 'Facture', variant: 'secondary' },
  RECEIPT: { label: 'Reçu', variant: 'outline' },
  IDENTITY: { label: 'Identité', variant: 'default' },
  CERTIFICATE: { label: 'Certificat', variant: 'secondary' },
  PHOTO: { label: 'Photo', variant: 'outline' },
  REPORT: { label: 'Rapport', variant: 'default' },
  OTHER: { label: 'Autre', variant: 'outline' },
};

const FOLDER_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Tous les dossiers' },
  ...folderOptions,
];

const TYPE_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Tous les types' },
  ...typeOptions,
];

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <FileText className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">Aucun document</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Aucun document téléchargé.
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

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

type EntityType = 'owner' | 'tenant' | 'property' | 'building' | 'contract';
type TemplateType = 'contract' | 'rentCertificate' | 'paymentNotice' | 'formalNotice' | 'terminationNotice' | 'ownerStatement' | 'tenantProfile' | 'buildingSheet' | 'propertySheet';

const entityLabelMap: Record<EntityType, string> = {
  owner: 'Propriétaire',
  tenant: 'Locataire',
  property: 'Bien',
  building: 'Immeuble',
  contract: 'Contrat',
};

const templateOptions: { value: TemplateType; label: string; icon: React.ElementType; entityTypes: EntityType[] }[] = [
  { value: 'ownerStatement', label: 'Relevé propriétaire', icon: Wallet, entityTypes: ['owner'] },
  { value: 'tenantProfile', label: 'Profil locataire', icon: User, entityTypes: ['tenant'] },
  { value: 'buildingSheet', label: "Fiche d'immeuble", icon: Building2, entityTypes: ['building'] },
  { value: 'propertySheet', label: 'Fiche de bien', icon: Home, entityTypes: ['property'] },
  { value: 'contract', label: 'Contrat de bail', icon: FileSignature, entityTypes: ['contract'] },
  { value: 'rentCertificate', label: "Attestation de loyer", icon: FileCheck, entityTypes: ['contract'] },
  { value: 'paymentNotice', label: 'Relance — Impayé', icon: AlertTriangle, entityTypes: ['contract'] },
  { value: 'formalNotice', label: 'Mise en demeure', icon: AlertTriangle, entityTypes: ['contract'] },
  { value: 'terminationNotice', label: 'Notification de résiliation', icon: ScrollText, entityTypes: ['contract'] },
];

export function DocumentsPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const [activeTab, setActiveTab] = useState<'documents' | 'generate'>('documents');
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingDocument, setDeletingDocument] = useState<Document | null>(null);

  const [entityType, setEntityType] = useState<EntityType>('contract');
  const [entityId, setEntityId] = useState('');
  const [templateType, setTemplateType] = useState<TemplateType>('contract');

  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: 'Document',
  });

  const form = useForm<DocumentFormData>({
    resolver: zodResolver(documentSchema),
    defaultValues: {
      name: '',
      type: '',
      folder: '',
      relatedEntityType: '',
      relatedEntityId: '',
    },
  });

  const { data: documents, isLoading, isError, refetch } = useQuery({
    queryKey: ['documents', search, folderFilter, typeFilter],
    queryFn: () =>
      documentsApi.list({
        ...(search ? { search } : {}),
        ...(folderFilter !== 'ALL' ? { folder: folderFilter } : {}),
        ...(typeFilter !== 'ALL' ? { type: typeFilter } : {}),
      }),
    select: (res) => res.data.data as Document[],
  });

  const { data: owners } = useQuery({
    queryKey: ['owners-list-doc'],
    queryFn: () => ownersApi.list({ limit: '100' }),
    select: (res) => res.data.data as Owner[],
    enabled: activeTab === 'generate' && entityType === 'owner',
  });

  const { data: tenants } = useQuery({
    queryKey: ['tenants-list-doc'],
    queryFn: () => tenantsApi.list({ limit: '100' }),
    select: (res) => res.data.data as Tenant[],
    enabled: activeTab === 'generate' && entityType === 'tenant',
  });

  const { data: properties } = useQuery({
    queryKey: ['properties-list-doc'],
    queryFn: () => propertiesApi.list({ limit: '100' }),
    select: (res) => res.data.data as Property[],
    enabled: activeTab === 'generate' && entityType === 'property',
  });

  const { data: buildings } = useQuery({
    queryKey: ['buildings-list-doc'],
    queryFn: () => buildingsApi.list({ limit: '100' }),
    select: (res) => res.data.data as Building[],
    enabled: activeTab === 'generate' && entityType === 'building',
  });

  const { data: contracts } = useQuery({
    queryKey: ['contracts-list-doc'],
    queryFn: () => contractsApi.list({ limit: '100' }),
    select: (res) => res.data.data as Contract[],
    enabled: activeTab === 'generate' && entityType === 'contract',
  });

  const { data: buildingUnits } = useQuery({
    queryKey: ['building-units-doc', entityId],
    queryFn: () => buildingsApi.getUnits({ buildingId: entityId, limit: '100' }),
    select: (res) => res.data.data as Unit[],
    enabled: activeTab === 'generate' && entityType === 'building' && !!entityId,
  });

  const { data: ownerContracts } = useQuery({
    queryKey: ['owner-contracts-doc', entityId],
    queryFn: () => contractsApi.list({ ownerId: entityId, limit: '100' }),
    select: (res) => res.data.data as Contract[],
    enabled: activeTab === 'generate' && entityType === 'owner' && !!entityId,
  });

  const { data: tenantContracts } = useQuery({
    queryKey: ['tenant-contracts-doc', entityId],
    queryFn: () => contractsApi.list({ tenantId: entityId, limit: '100' }),
    select: (res) => res.data.data as Contract[],
    enabled: activeTab === 'generate' && entityType === 'tenant' && !!entityId,
  });

  const { data: tenantPayments } = useQuery({
    queryKey: ['tenant-payments-doc', entityId],
    queryFn: () => paymentsApi.list({ tenantId: entityId, limit: '50' }),
    select: (res) => res.data.data as Payment[],
    enabled: activeTab === 'generate' && entityType === 'tenant' && !!entityId,
  });

  const selectedContract = contracts?.find((c) => c.id === entityId);
  const selectedOwner = owners?.find((o) => o.id === entityId);
  const selectedTenant = tenants?.find((t) => t.id === entityId);
  const selectedProperty = properties?.find((p) => p.id === entityId);
  const selectedBuilding = buildings?.find((b) => b.id === entityId);

  const createMutation = useMutation({
    mutationFn: (data: FormData) => documentsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      toast.success('Document téléchargé avec succès');
      setDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors du téléchargement du document');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => documentsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      toast.success('Document supprimé avec succès');
      setDeleteDialogOpen(false);
      setDeletingDocument(null);
    },
    onError: () => {
      toast.error('Erreur lors de la suppression du document');
    },
  });

  const handleCreate = () => {
    form.reset({ name: '', type: '', folder: '', relatedEntityType: '', relatedEntityId: '' });
    setDialogOpen(true);
  };

  const handleDelete = (doc: Document) => {
    setDeletingDocument(doc);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (deletingDocument) deleteMutation.mutate(deletingDocument.id);
  };

  const onSubmit = (data: DocumentFormData) => {
    const formData = new FormData();
    formData.append('name', data.name);
    formData.append('type', data.type);
    formData.append('folder', data.folder);
    if (data.relatedEntityType) formData.append('relatedEntityType', data.relatedEntityType);
    if (data.relatedEntityId) formData.append('relatedEntityId', data.relatedEntityId);
    if (data.file && data.file[0]) {
      formData.append('file', data.file[0]);
    }
    createMutation.mutate(formData);
  };

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const handleGenerate = () => {
    setTimeout(() => handlePrint(), 200);
  };

  const entityOptions = useMemo(() => {
    let list: { id: string; label: string }[] = [];
    switch (entityType) {
      case 'owner':
        list = (owners ?? []).map((o) => ({ id: o.id, label: `${o.firstName} ${o.lastName}` }));
        break;
      case 'tenant':
        list = (tenants ?? []).map((t) => ({ id: t.id, label: `${t.firstName} ${t.lastName}` }));
        break;
      case 'property':
        list = (properties ?? []).map((p) => ({ id: p.id, label: p.name }));
        break;
      case 'building':
        list = (buildings ?? []).map((b) => ({ id: b.id, label: b.name }));
        break;
      case 'contract':
        list = (contracts ?? []).map((c) => ({ id: c.id, label: `${c.reference} — ${c.tenant.firstName} ${c.tenant.lastName}` }));
        break;
    }
    return list;
  }, [entityType, owners, tenants, properties, buildings, contracts]);

  const columns: ColumnDef<Document>[] = [
    {
      accessorKey: 'name',
      header: 'Nom',
      cell: ({ row }) => (
        <span className="font-medium">{row.original.name}</span>
      ),
    },
    {
      accessorKey: 'type',
      header: 'Type',
      cell: ({ row }) => {
        const config = typeConfig[row.original.type] ?? { label: row.original.type, variant: 'outline' as const };
        return <Badge variant={config.variant}>{config.label}</Badge>;
      },
    },
    {
      accessorKey: 'folder',
      header: 'Dossier',
      cell: ({ row }) => {
        const folder = folderOptions.find((f) => f.value === row.original.folder);
        return <Badge variant="outline">{folder?.label ?? row.original.folder}</Badge>;
      },
    },
    {
      id: 'entity',
      header: 'Entité liée',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {row.original.relatedEntity?.name ?? '—'}
        </span>
      ),
    },
    {
      accessorKey: 'fileSize',
      header: 'Taille',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{formatFileSize(row.original.fileSize)}</span>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Date',
      enableSorting: true,
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => window.open(row.original.fileUrl, '_blank')} title="Voir">
            <Eye className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => { window.open(row.original.fileUrl, '_blank'); }} title="Télécharger">
            <Download className="h-4 w-4" />
          </Button>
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
      <PageHeader
        title="Documents"
        description="Gérez et générez vos documents"
      >
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Télécharger
        </Button>
      </PageHeader>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'documents' | 'generate')}>
        <TabsList>
          <TabsTrigger value="documents" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Mes documents
          </TabsTrigger>
          <TabsTrigger value="generate" className="flex items-center gap-2">
            <Printer className="h-4 w-4" />
            Générer un document
          </TabsTrigger>
        </TabsList>

        <TabsContent value="documents" className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Rechercher..." value={search} onChange={(e) => handleSearchChange(e.target.value)} className="pl-10" />
            </div>
            <Select value={folderFilter} onValueChange={setFolderFilter}>
              <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {FOLDER_FILTER_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TYPE_FILTER_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isError ? (
            <ErrorState message="Une erreur est survenue lors du chargement des documents." onRetry={() => refetch()} />
          ) : isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : documents && documents.length === 0 ? (
            <EmptyState />
          ) : (
            <DataTable columns={columns} data={documents ?? []} onSearch={handleSearchChange} searchPlaceholder="Rechercher..." />
          )}
        </TabsContent>

        <TabsContent value="generate" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Générer un document</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Type d'entité</Label>
                  <Select value={entityType} onValueChange={(v) => { setEntityType(v as EntityType); setEntityId(''); }}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(entityLabelMap).map(([value, label]) => (
                        <SelectItem key={value} value={value}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>{entityLabelMap[entityType]}</Label>
                  <Select value={entityId} onValueChange={setEntityId} disabled={entityOptions.length === 0}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner..." />
                    </SelectTrigger>
                    <SelectContent>
                      {entityOptions.map((opt) => (
                        <SelectItem key={opt.id} value={opt.id}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Type de document</Label>
                  <Select value={templateType} onValueChange={(v) => setTemplateType(v as TemplateType)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {templateOptions.filter((t) => t.entityTypes.includes(entityType)).map((opt: typeof templateOptions[0]) => {
                        const Icon = opt.icon;
                        return (
                          <SelectItem key={opt.value} value={opt.value}>
                            <span className="flex items-center gap-2"><Icon className="h-3.5 w-3.5" />{opt.label}</span>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button onClick={handleGenerate} disabled={!entityId}>
                <Printer className="mr-2 h-4 w-4" />
                Générer et imprimer
              </Button>
            </CardContent>
          </Card>

          <div className="hidden">
            {entityId && selectedContract && templateType === 'contract' && (
              <ContractPrint ref={printRef} contract={selectedContract} agency={user?.agency} />
            )}
            {entityId && selectedContract && templateType === 'rentCertificate' && (
              <RentCertificatePrint
                ref={printRef}
                tenantName={`${selectedContract.tenant.firstName} ${selectedContract.tenant.lastName}`}
                propertyName={selectedContract.property?.name ?? selectedContract.unit?.name ?? ''}
                propertyAddress={selectedContract.property?.address ?? ''}
                period={{ start: selectedContract.startDate, end: selectedContract.endDate }}
                totalPaid={selectedContract.totalAmount}
                contractRef={selectedContract.reference}
                ownerName={selectedContract.owner ? `${selectedContract.owner.firstName} ${selectedContract.owner.lastName}` : ''}
                agency={user?.agency}
              />
            )}
            {entityId && selectedContract && (templateType === 'paymentNotice' || templateType === 'formalNotice' || templateType === 'terminationNotice') && (
              <NoticePrint
                ref={printRef}
                noticeType={templateType === 'paymentNotice' ? 'PAYMENT_REMINDER' : templateType === 'formalNotice' ? 'FORMAL_NOTICE' : 'TERMINATION'}
                recipientName={`${selectedContract.tenant.firstName} ${selectedContract.tenant.lastName}`}
                contractRef={selectedContract.reference}
                propertyName={selectedContract.property?.name ?? selectedContract.unit?.name ?? ''}
                propertyAddress={selectedContract.property?.address ?? ''}
                agency={user?.agency}
              />
            )}
            {entityId && selectedOwner && templateType === 'ownerStatement' && (
              <OwnerStatementPrint
                ref={printRef}
                owner={selectedOwner}
                properties={properties ?? []}
                buildings={buildings ?? []}
                activeContracts={(ownerContracts ?? []).filter((c) => c.status === 'ACTIVE')}
                stats={{ totalProperties: 0, totalBuildings: 0, totalContracts: 0, totalRevenue: 0, totalRents: 0, totalCommissions: 0, netAmount: 0 }}
                startDate=""
                endDate=""
                agency={user?.agency}
              />
            )}
            {entityId && selectedTenant && templateType === 'tenantProfile' && (
              <TenantProfilePrint
                ref={printRef}
                tenant={selectedTenant}
                contracts={tenantContracts ?? []}
                payments={tenantPayments ?? []}
              />
            )}
            {entityId && selectedBuilding && templateType === 'buildingSheet' && (
              <BuildingPrint
                ref={printRef}
                building={selectedBuilding}
                units={buildingUnits ?? []}
                agency={user?.agency}
              />
            )}
            {entityId && selectedProperty && templateType === 'propertySheet' && (
              <PropertyPrint
                ref={printRef}
                property={selectedProperty}
                agency={user?.agency}
              />
            )}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Télécharger un document</DialogTitle>
            <DialogDescription>
              Sélectionnez un fichier à télécharger.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nom <span className="text-destructive">*</span></Label>
              <Input id="name" {...form.register('name')} error={!!form.formState.errors.name} />
              {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Type <span className="text-destructive">*</span></Label>
                <Select value={form.watch('type')} onValueChange={(v) => form.setValue('type', v)}>
                  <SelectTrigger className={form.formState.errors.type ? 'border-destructive' : ''}>
                    <SelectValue placeholder="Sélectionner" />
                  </SelectTrigger>
                  <SelectContent>
                    {typeOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.type && <p className="text-xs text-destructive">{form.formState.errors.type.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Dossier <span className="text-destructive">*</span></Label>
                <Select value={form.watch('folder')} onValueChange={(v) => form.setValue('folder', v)}>
                  <SelectTrigger className={form.formState.errors.folder ? 'border-destructive' : ''}>
                    <SelectValue placeholder="Sélectionner" />
                  </SelectTrigger>
                  <SelectContent>
                    {folderOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.folder && <p className="text-xs text-destructive">{form.formState.errors.folder.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Type d'entité liée</Label>
                <Select value={form.watch('relatedEntityType') ?? ''} onValueChange={(v) => form.setValue('relatedEntityType', v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner" />
                  </SelectTrigger>
                  <SelectContent>
                    {entityTypeOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>ID de l'entité</Label>
                <Input {...form.register('relatedEntityId')} placeholder="ID" />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="file">Fichier</Label>
              <Input
                id="file"
                type="file"
                onChange={(e) => form.setValue('file', e.target.files ?? undefined)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setDialogOpen(false); form.reset(); }}>
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Téléchargement...' : 'Télécharger'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer le document</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer "{deletingDocument?.name}" ? Cette action est irréversible.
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
