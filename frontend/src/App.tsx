import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { AppLayout } from '@/components/layout/AppLayout';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { LandingPage } from '@/features/landing/LandingPage';
import { FeaturesPage } from '@/features/landing/FeaturesPage';
import { AboutPage } from '@/features/landing/AboutPage';
import { ContactPage } from '@/features/landing/ContactPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { BuildingsPage } from '@/features/buildings/BuildingsPage';
import { BuildingDetailPage } from '@/features/buildings/BuildingDetailPage';
import { PropertiesPage } from '@/features/properties/PropertiesPage';
import { OwnersPage } from '@/features/owners/OwnersPage';
import { OwnerDetailPage } from '@/features/owners/OwnerDetailPage';
import { TenantsPage } from '@/features/tenants/TenantsPage';
import { TenantDetailPage } from '@/features/tenants/TenantDetailPage';
import { ContractsPage } from '@/features/contracts/ContractsPage';
import { ContractDetailPage } from '@/features/contracts/ContractDetailPage';
import { RentsPage } from '@/features/rents/RentsPage';
import { PaymentsPage } from '@/features/payments/PaymentsPage';
import { CommissionsPage } from '@/features/commissions/CommissionsPage';
import { SettlementsPage } from '@/features/settlements/SettlementsPage';
import { MaintenancePage } from '@/features/maintenance/MaintenancePage';
import { ProvidersPage } from '@/features/maintenance/ProvidersPage';
import { InspectionsPage } from '@/features/inspections/InspectionsPage';
import { DocumentsPage } from '@/features/documents/DocumentsPage';
import { ReportsPage } from '@/features/reports/ReportsPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { AgenciesPage } from '@/features/agencies/AgenciesPage';
import { AgencyDetailPage } from '@/features/agencies/AgencyDetailPage';
import { ProfilePage } from '@/features/auth/ProfilePage';
import { ActivityPage } from '@/features/activity/ActivityPage';
import { ChargesPage } from '@/features/charges/ChargesPage';
import { DepositsPage } from '@/features/deposits/DepositsPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  if (isAuthenticated) return <Navigate to="/app/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/features" element={<FeaturesPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/login" element={<PublicRoute><AuthLayout><LoginPage /></AuthLayout></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><AuthLayout><RegisterPage /></AuthLayout></PublicRoute>} />
      <Route path="/app" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/app/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="buildings" element={<BuildingsPage />} />
        <Route path="buildings/:id" element={<BuildingDetailPage />} />
        <Route path="properties" element={<PropertiesPage />} />
        <Route path="owners" element={<OwnersPage />} />
        <Route path="owners/:id" element={<OwnerDetailPage />} />
        <Route path="tenants" element={<TenantsPage />} />
        <Route path="tenants/:id" element={<TenantDetailPage />} />
        <Route path="contracts" element={<ContractsPage />} />
        <Route path="contracts/:id" element={<ContractDetailPage />} />
        <Route path="rents" element={<RentsPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="commissions" element={<CommissionsPage />} />
        <Route path="settlements" element={<SettlementsPage />} />
        <Route path="deposits" element={<DepositsPage />} />
        <Route path="maintenance" element={<MaintenancePage />} />
        <Route path="providers" element={<ProvidersPage />} />
        <Route path="inspections" element={<InspectionsPage />} />
        <Route path="documents" element={<DocumentsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="activity" element={<ActivityPage />} />
        <Route path="charges" element={<ChargesPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="agencies" element={<AgenciesPage />} />
        <Route path="agencies/:id" element={<AgencyDetailPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
