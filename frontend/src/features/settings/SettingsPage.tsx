import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api, { agenciesApi, authApi } from '@/services/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthStore } from '@/stores/authStore';
import { Save, Bell, Percent, Building2, Shield } from 'lucide-react';

const agencySchema = z.object({
  name: z.string().min(1, 'Le nom est requis'),
  email: z.string().email('Email invalide'),
  phone: z.string().min(1, 'Le téléphone est requis'),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  taxId: z.string().optional(),
  website: z.string().optional(),
});

const commissionSchema = z.object({
  managementPercent: z.coerce.number().min(0).max(100),
  managementFixed: z.coerce.number().min(0),
  locationPercent: z.coerce.number().min(0).max(100),
  locationMonths: z.coerce.number().min(0),
  renewalPercent: z.coerce.number().min(0).max(100),
  renewalFixed: z.coerce.number().min(0),
});

const notificationSchema = z.object({
  paymentReceived: z.boolean(),
  contractEnding: z.boolean(),
  maintenanceRequest: z.boolean(),
  newTenant: z.boolean(),
  newOwner: z.boolean(),
  settlementReady: z.boolean(),
  inspectionDue: z.boolean(),
  rentReminder: z.boolean(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Le mot de passe actuel est requis'),
  newPassword: z.string().min(6, 'Le nouveau mot de passe doit contenir au moins 6 caractères'),
  confirmPassword: z.string().min(1, 'La confirmation est requise'),
}).refine((d) => d.newPassword === d.confirmPassword, {
  message: 'Les mots de passe ne correspondent pas',
  path: ['confirmPassword'],
});

type AgencyFormData = z.infer<typeof agencySchema>;
type CommissionFormData = z.infer<typeof commissionSchema>;
type NotificationFormData = z.infer<typeof notificationSchema>;
type PasswordFormData = z.infer<typeof passwordSchema>;

function GeneralTab() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const { data: settingsData } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get('/settings'),
    select: (res) => res.data.data?.contact as AgencyFormData | undefined,
  });

  const form = useForm<AgencyFormData>({
    resolver: zodResolver(agencySchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      country: '',
      taxId: '',
      website: '',
    },
  });

  useEffect(() => {
    if (settingsData) {
      form.reset(settingsData);
    }
  }, [settingsData, form]);

  const updateMutation = useMutation({
    mutationFn: (data: AgencyFormData) => agenciesApi.update(user?.agency?.id ?? '', data as Record<string, unknown>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth'] });
      toast.success('Informations mises à jour avec succès');
    },
    onError: () => {
      toast.error('Erreur lors de la mise à jour');
    },
  });

  const onSubmit = (data: AgencyFormData) => {
    updateMutation.mutate(data);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="h-5 w-5" />
          Informations de l'agence
        </CardTitle>
        <CardDescription>
          Modifiez les informations générales de votre agence.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nom de l'agence <span className="text-destructive">*</span></Label>
              <Input id="name" {...form.register('name')} error={!!form.formState.errors.name} />
              {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email <span className="text-destructive">*</span></Label>
              <Input id="email" type="email" {...form.register('email')} error={!!form.formState.errors.email} />
              {form.formState.errors.email && <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="phone">Téléphone <span className="text-destructive">*</span></Label>
              <Input id="phone" {...form.register('phone')} error={!!form.formState.errors.phone} />
              {form.formState.errors.phone && <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="website">Site web</Label>
              <Input id="website" {...form.register('website')} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="address">Adresse</Label>
            <Input id="address" {...form.register('address')} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="city">Ville</Label>
              <Input id="city" {...form.register('city')} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="country">Pays</Label>
              <Input id="country" {...form.register('country')} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="taxId">Identifiant fiscal</Label>
            <Input id="taxId" {...form.register('taxId')} />
          </div>

          <Button type="submit" disabled={updateMutation.isPending}>
            <Save className="mr-2 h-4 w-4" />
            {updateMutation.isPending ? 'Enregistrement...' : 'Enregistrer'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function CommissionsTab() {
  const form = useForm<CommissionFormData>({
    resolver: zodResolver(commissionSchema),
    defaultValues: {
      managementPercent: 8,
      managementFixed: 0,
      locationPercent: 50,
      locationMonths: 1,
      renewalPercent: 50,
      renewalFixed: 0,
    },
  });

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get('/settings'),
    select: (res) => res.data.data?.settings?.commissions as CommissionFormData | undefined,
  });

  useEffect(() => {
    if (settings) {
      form.reset(settings);
    }
  }, [settings, form]);

  const updateMutation = useMutation({
    mutationFn: (data: CommissionFormData) =>
      api.put('/settings/commissions', data),
    onSuccess: () => {
      toast.success('Configuration des commissions mise à jour avec succès');
    },
    onError: () => {
      toast.error("Erreur lors de la mise à jour de la configuration");
    },
  });

  const onSubmit = (data: CommissionFormData) => {
    updateMutation.mutate(data);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Percent className="h-5 w-5" />
          Configuration des commissions
        </CardTitle>
        <CardDescription>
          Définissez les taux et montants des commissions.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div>
            <h3 className="text-sm font-medium mb-3">Commission de gestion</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="managementPercent">Pourcentage (%)</Label>
                <Input id="managementPercent" type="number" min="0" max="100" step="0.1" {...form.register('managementPercent', { valueAsNumber: true })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="managementFixed">Montant fixe</Label>
                <Input id="managementFixed" type="number" min="0" {...form.register('managementFixed', { valueAsNumber: true })} />
              </div>
            </div>
          </div>

          <Separator />

          <div>
            <h3 className="text-sm font-medium mb-3">Commission de location</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="locationPercent">Pourcentage (%)</Label>
                <Input id="locationPercent" type="number" min="0" max="100" step="0.1" {...form.register('locationPercent', { valueAsNumber: true })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="locationMonths">Nombre de mois</Label>
                <Input id="locationMonths" type="number" min="0" {...form.register('locationMonths', { valueAsNumber: true })} />
              </div>
            </div>
          </div>

          <Separator />

          <div>
            <h3 className="text-sm font-medium mb-3">Commission de renouvellement</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="renewalPercent">Pourcentage (%)</Label>
                <Input id="renewalPercent" type="number" min="0" max="100" step="0.1" {...form.register('renewalPercent', { valueAsNumber: true })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="renewalFixed">Montant fixe</Label>
                <Input id="renewalFixed" type="number" min="0" {...form.register('renewalFixed', { valueAsNumber: true })} />
              </div>
            </div>
          </div>

          <Button type="submit" disabled={updateMutation.isPending}>
            <Save className="mr-2 h-4 w-4" />
            {updateMutation.isPending ? 'Enregistrement...' : 'Enregistrer'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function NotificationsTab() {
  const form = useForm<NotificationFormData>({
    defaultValues: {
      paymentReceived: true,
      contractEnding: true,
      maintenanceRequest: true,
      newTenant: true,
      newOwner: true,
      settlementReady: true,
      inspectionDue: false,
      rentReminder: true,
    },
  });

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get('/settings'),
    select: (res) => res.data.data?.settings?.notifications as NotificationFormData | undefined,
  });

  useEffect(() => {
    if (settings) {
      form.reset(settings);
    }
  }, [settings, form]);

  const updateMutation = useMutation({
    mutationFn: (data: NotificationFormData) =>
      api.put('/settings/notifications', data),
    onSuccess: () => {
      toast.success('Préférences de notifications mises à jour avec succès');
    },
    onError: () => {
      toast.error('Erreur lors de la mise à jour des préférences');
    },
  });

  const onSubmit = (data: NotificationFormData) => {
    updateMutation.mutate(data);
  };

  const notifications = [
    { key: 'paymentReceived', label: 'Paiement reçu', description: 'Notification lors de la réception d\'un paiement' },
    { key: 'contractEnding', label: 'Fin de contrat', description: 'Notification lorsqu\'un contrat approche de sa date de fin' },
    { key: 'maintenanceRequest', label: 'Demande de maintenance', description: 'Notification pour toute nouvelle demande de maintenance' },
    { key: 'newTenant', label: 'Nouveau locataire', description: 'Notification lors de l\'ajout d\'un nouveau locataire' },
    { key: 'newOwner', label: 'Nouveau propriétaire', description: 'Notification lors de l\'ajout d\'un nouveau propriétaire' },
    { key: 'settlementReady', label: 'Décompte prêt', description: 'Notification lorsqu\'un décompte propriétaire est prêt' },
    { key: 'inspectionDue', label: 'Inspection à prévoir', description: 'Notification pour les inspections à planifier' },
    { key: 'rentReminder', label: 'Rappel de loyer', description: 'Notification de rappel pour les loyers impayés' },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Notifications
        </CardTitle>
        <CardDescription>
          Gérez vos préférences de notification.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className="space-y-4">
            {notifications.map((n) => (
              <div key={n.key} className="flex items-center justify-between">
                <div>
                  <Label className="font-medium">{n.label}</Label>
                  <p className="text-sm text-muted-foreground">{n.description}</p>
                </div>
                <Switch
                  checked={form.watch(n.key as keyof NotificationFormData)}
                  onCheckedChange={(v) => form.setValue(n.key as keyof NotificationFormData, v)}
                />
              </div>
            ))}
          </div>

          <Button type="submit" disabled={updateMutation.isPending}>
            <Save className="mr-2 h-4 w-4" />
            {updateMutation.isPending ? 'Enregistrement...' : 'Enregistrer'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function SecurityTab() {
  const form = useForm<PasswordFormData>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const mutation = useMutation({
    mutationFn: (data: { currentPassword: string; newPassword: string }) =>
      authApi.changePassword(data),
    onSuccess: () => {
      toast.success('Mot de passe modifié avec succès');
      form.reset();
    },
    onError: () => {
      toast.error('Erreur lors du changement de mot de passe');
    },
  });

  const onSubmit = (data: PasswordFormData) => {
    mutation.mutate({ currentPassword: data.currentPassword, newPassword: data.newPassword });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mot de passe</CardTitle>
        <CardDescription>Modifiez votre mot de passe de connexion</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 max-w-sm">
          <div className="space-y-2">
            <Label htmlFor="currentPassword">Mot de passe actuel</Label>
            <PasswordInput id="currentPassword" {...form.register('currentPassword')} error={!!form.formState.errors.currentPassword} />
            {form.formState.errors.currentPassword && <p className="text-xs text-destructive">{form.formState.errors.currentPassword.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="newPassword">Nouveau mot de passe</Label>
            <PasswordInput id="newPassword" {...form.register('newPassword')} error={!!form.formState.errors.newPassword} />
            {form.formState.errors.newPassword && <p className="text-xs text-destructive">{form.formState.errors.newPassword.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirmer le mot de passe</Label>
            <PasswordInput id="confirmPassword" {...form.register('confirmPassword')} error={!!form.formState.errors.confirmPassword} />
            {form.formState.errors.confirmPassword && <p className="text-xs text-destructive">{form.formState.errors.confirmPassword.message}</p>}
          </div>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Modification...' : 'Modifier le mot de passe'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function PrivacyTab() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Confidentialité
          </CardTitle>
          <CardDescription>
            Politique de confidentialité d'AgencePlus
          </CardDescription>
        </CardHeader>
        <CardContent className="prose prose-sm max-w-none text-muted-foreground space-y-4">
          <p>
            AgencePlus s'engage à protéger la confidentialité des données de ses utilisateurs.
            Les informations collectées via cette plateforme sont utilisées uniquement dans le cadre
            de la gestion locative et ne sont en aucun cas partagées avec des tiers sans consentement.
          </p>
          <p>
            Les données personnelles (nom, email, téléphone, adresse) sont stockées de manière sécurisée
            et ne sont accessibles qu'aux utilisateurs autorisés de l'agence concernée.
          </p>
          <p>
            Conformément à la réglementation en vigueur, vous disposez d'un droit d'accès, de rectification
            et de suppression de vos données. Pour exercer ces droits, veuillez contacter l'administrateur
            de votre agence.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Conditions d'utilisation</CardTitle>
          <CardDescription>
            Règles d'utilisation de la plateforme AgencePlus
          </CardDescription>
        </CardHeader>
        <CardContent className="prose prose-sm max-w-none text-muted-foreground space-y-4">
          <p>
            En utilisant AgencePlus, vous acceptez les présentes conditions d'utilisation.
            La plateforme est fournie à des fins de gestion immobilière et locative.
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>Vous devez fournir des informations exactes et à jour lors de votre inscription.</li>
            <li>Vous êtes responsable de la confidentialité de vos identifiants de connexion.</li>
            <li>L'utilisation de la plateforme doit être conforme aux lois et réglementations en vigueur.</li>
            <li>Il est interdit d'utiliser la plateforme à des fins frauduleuses ou illégales.</li>
            <li>Les données saisies doivent être exactes et ne pas porter atteinte aux droits des tiers.</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sanctions et suspension</CardTitle>
          <CardDescription>
            Non-respect des conditions d'utilisation
          </CardDescription>
        </CardHeader>
        <CardContent className="prose prose-sm max-w-none text-muted-foreground space-y-4">
          <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4">
            <p className="font-semibold text-destructive">
              Le propriétaire de cette plateforme se réserve le droit de suspendre ou résilier
              tout compte en cas de non-respect des conditions d'utilisation.
            </p>
          </div>
          <p>
            Les comportements suivants peuvent entraîner une suspension immédiate du compte :
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>Utilisation abusive ou frauduleuse de la plateforme</li>
            <li>Saisie délibérée d'informations fausses ou trompeuses</li>
            <li>Tentative d'accès non autorisé aux données d'autres agences</li>
            <li>Violation des lois et réglementations applicables</li>
            <li>Non-respect des obligations contractuelles envers les locataires ou propriétaires</li>
            <li>Utilisation de la plateforme pour des activités illicites</li>
          </ul>
          <p>
            En cas de suspension, l'agence concernée sera notifiée par email et pourra contacter
            l'administrateur pour toute réclamation ou demande de réactivation.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Paramètres" description="Gérez les paramètres de votre agence" />

      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">Général</TabsTrigger>
          <TabsTrigger value="commissions">Commissions</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="security">Sécurité</TabsTrigger>
          <TabsTrigger value="privacy">Confidentialité</TabsTrigger>
        </TabsList>
        <div className="mt-6">
          <TabsContent value="general"><GeneralTab /></TabsContent>
          <TabsContent value="commissions"><CommissionsTab /></TabsContent>
          <TabsContent value="notifications"><NotificationsTab /></TabsContent>
          <TabsContent value="security"><SecurityTab /></TabsContent>
          <TabsContent value="privacy"><PrivacyTab /></TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
