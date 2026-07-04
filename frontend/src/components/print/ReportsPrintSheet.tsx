import React from 'react';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Agency } from '@/types';

type OccupiedUnit = {
  id: string;
  name: string;
  type: string;
  rentAmount: number;
  building: { id: string; name: string; address: string; city?: string | null } | null;
  tenant: { firstName: string; lastName: string; phone?: string | null } | null;
  contractReference: string | null;
};

type ReportsPrintSheetProps = {
  activeTab: 'financial' | 'occupancy' | 'commissions' | 'owner' | 'building';
  agency?: Agency | null;
  startDate: string;
  endDate: string;
  financial?: any;
  occupancy?: any;
  commissions?: any;
  owner?: any;
  building?: any;
};

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-base font-bold border-b border-gray-300 mb-3 pb-1 uppercase">{children}</h2>;
}

function Header({ agency, title, startDate, endDate }: { agency?: Agency | null; title: string; startDate: string; endDate: string }) {
  return (
    <div className="flex justify-between items-end border-b-2 border-black pb-4 mb-8">
      <div>
        <h1 className="text-3xl font-bold uppercase">{title}</h1>
        <p className="text-gray-500 mt-1 text-xs">Période du <strong>{formatDate(startDate)}</strong> au <strong>{formatDate(endDate)}</strong></p>
      </div>
      <div className="text-right">
        <h2 className="font-bold text-lg">{agency?.name ?? 'AGENCE PLUS'}</h2>
        {agency?.email && <p className="text-xs text-gray-600">{agency.email}</p>}
        {agency?.phone && <p className="text-xs text-gray-600">{agency.phone}</p>}
        {agency?.address && <p className="text-xs text-gray-600">{agency.address}</p>}
      </div>
    </div>
  );
}

export const ReportsPrintSheet = React.forwardRef<HTMLDivElement, ReportsPrintSheetProps>(
  ({ activeTab, agency, startDate, endDate, financial, occupancy, commissions, owner, building }, ref) => {
    const data = activeTab === 'financial' ? financial : activeTab === 'occupancy' ? occupancy : activeTab === 'commissions' ? commissions : activeTab === 'owner' ? owner : building;

    return (
      <div ref={ref} className="p-8 max-w-4xl mx-auto bg-white text-black text-sm" style={{ fontFamily: 'Arial, sans-serif' }}>
        <Header
          agency={agency}
          title={
            activeTab === 'financial' ? 'Rapport Financier'
              : activeTab === 'occupancy' ? 'Rapport d Occupation'
              : activeTab === 'commissions' ? 'Rapport des Commissions'
              : activeTab === 'owner' ? 'Rapport Propriétaire'
              : 'Rapport Immeuble'
          }
          startDate={startDate}
          endDate={endDate}
        />

        <p className="text-gray-500 text-xs mb-6">
          Édité le <strong>{formatDate(new Date().toISOString())}</strong>
        </p>

        {activeTab === 'financial' && data && (
          <>
            <SectionTitle>1. Synthèse financière</SectionTitle>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Revenus</p>
                <p className="text-xl font-bold">{formatCurrency(data.summary?.totalIncome ?? 0)}</p>
              </div>
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Dépenses</p>
                <p className="text-xl font-bold">{formatCurrency(data.summary?.totalExpenses ?? 0)}</p>
              </div>
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Commissions</p>
                <p className="text-xl font-bold">{formatCurrency(data.summary?.totalCommissions ?? 0)}</p>
              </div>
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Net</p>
                <p className="text-xl font-bold text-green-700">{formatCurrency(data.summary?.netIncome ?? 0)}</p>
              </div>
            </div>

            <SectionTitle>2. Dépenses par catégorie</SectionTitle>
            <table className="w-full border-collapse border border-gray-300 text-xs">
              <thead className="bg-gray-100"><tr><th className="border border-gray-300 px-2 py-1.5 text-left">Catégorie</th><th className="border border-gray-300 px-2 py-1.5 text-right">Montant</th></tr></thead>
              <tbody>
                {(data.expensesByCategory ?? []).map((row: any) => (
                  <tr key={row.category}><td className="border border-gray-300 px-2 py-1.5">{row.category}</td><td className="border border-gray-300 px-2 py-1.5 text-right">{formatCurrency(row.amount ?? 0)}</td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {activeTab === 'occupancy' && data && (
          <>
            <SectionTitle>1. Synthèse</SectionTitle>
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Taux d'occupation</p>
                <p className="text-xl font-bold">{data.summary?.occupancyRate ?? 0}%</p>
              </div>
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Biens occupés</p>
                <p className="text-xl font-bold">{data.summary?.occupiedUnits ?? 0}</p>
              </div>
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Biens vacants</p>
                <p className="text-xl font-bold">{data.summary?.availableUnits ?? 0}</p>
              </div>
            </div>

            <SectionTitle>2. Biens occupés</SectionTitle>
            <table className="w-full border-collapse border border-gray-300 text-xs">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border border-gray-300 px-2 py-1.5 text-left">Immeuble</th>
                  <th className="border border-gray-300 px-2 py-1.5 text-left">Unité</th>
                  <th className="border border-gray-300 px-2 py-1.5 text-left">Locataire</th>
                  <th className="border border-gray-300 px-2 py-1.5 text-left">Contrat</th>
                  <th className="border border-gray-300 px-2 py-1.5 text-right">Loyer</th>
                </tr>
              </thead>
              <tbody>
                {(data.occupiedUnitsDetail ?? []).map((unit: OccupiedUnit) => (
                  <tr key={unit.id}>
                    <td className="border border-gray-300 px-2 py-1.5">{unit.building?.name ?? '—'}</td>
                    <td className="border border-gray-300 px-2 py-1.5">{unit.name} <span className="text-gray-500">({unit.type})</span></td>
                    <td className="border border-gray-300 px-2 py-1.5">{unit.tenant ? `${unit.tenant.firstName} ${unit.tenant.lastName}` : '—'}</td>
                    <td className="border border-gray-300 px-2 py-1.5">{unit.contractReference ?? '—'}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right">{formatCurrency(unit.rentAmount ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {activeTab === 'commissions' && data && (
          <>
            <SectionTitle>1. Synthèse des commissions</SectionTitle>
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Gestion</p>
                <p className="text-xl font-bold">{formatCurrency(data.byType?.find((t: any) => String(t.type).toUpperCase() === 'MANAGEMENT')?.amount ?? 0)}</p>
              </div>
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Location</p>
                <p className="text-xl font-bold">{formatCurrency(data.byType?.find((t: any) => String(t.type).toUpperCase() === 'LOCATION')?.amount ?? 0)}</p>
              </div>
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Total</p>
                <p className="text-xl font-bold">{formatCurrency(data.summary?.totalCommissions ?? 0)}</p>
              </div>
            </div>
          </>
        )}

        {activeTab === 'owner' && data && (
          <>
            <SectionTitle>1. Propriétaire</SectionTitle>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div><p className="text-xs uppercase text-gray-500 font-bold mb-1">Nom</p><p className="font-bold">{data.owner?.name ?? '—'}</p></div>
              <div><p className="text-xs uppercase text-gray-500 font-bold mb-1">Téléphone</p><p className="font-bold">{data.owner?.phone ?? '—'}</p></div>
              <div><p className="text-xs uppercase text-gray-500 font-bold mb-1">Email</p><p className="font-bold">{data.owner?.email ?? '—'}</p></div>
              <div><p className="text-xs uppercase text-gray-500 font-bold mb-1">Banque</p><p className="font-bold">{data.owner?.bankName ?? '—'}</p></div>
            </div>
            <SectionTitle>2. Bilan</SectionTitle>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Loyers perçus</p>
                <p className="text-xl font-bold">{formatCurrency(data.summary?.totalIncome ?? 0)}</p>
              </div>
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Net versé</p>
                <p className="text-xl font-bold">{formatCurrency(data.summary?.netAmount ?? 0)}</p>
              </div>
            </div>

            <SectionTitle>3. Contrats</SectionTitle>
            <table className="w-full border-collapse border border-gray-300 text-xs">
              <thead className="bg-gray-100">
                <tr><th className="border border-gray-300 px-2 py-1.5 text-left">Référence</th><th className="border border-gray-300 px-2 py-1.5 text-left">Locataire</th><th className="border border-gray-300 px-2 py-1.5 text-left">Bien</th><th className="border border-gray-300 px-2 py-1.5 text-right">Loyer</th></tr>
              </thead>
              <tbody>
                {(data.contracts ?? []).map((contract: any) => (
                  <tr key={contract.reference}>
                    <td className="border border-gray-300 px-2 py-1.5">{contract.reference}</td>
                    <td className="border border-gray-300 px-2 py-1.5">{contract.tenant}</td>
                    <td className="border border-gray-300 px-2 py-1.5">{contract.property}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right">{formatCurrency(contract.rentAmount ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {activeTab === 'building' && data && (
          <>
            <SectionTitle>1. Immeuble</SectionTitle>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div><p className="text-xs uppercase text-gray-500 font-bold mb-1">Nom</p><p className="font-bold">{data.building?.name ?? '—'}</p></div>
              <div><p className="text-xs uppercase text-gray-500 font-bold mb-1">Adresse</p><p className="font-bold">{data.building?.address ?? '—'}</p></div>
              <div><p className="text-xs uppercase text-gray-500 font-bold mb-1">Ville</p><p className="font-bold">{data.building?.city ?? '—'}</p></div>
              <div><p className="text-xs uppercase text-gray-500 font-bold mb-1">Propriétaire</p><p className="font-bold">{data.building?.owner ?? '—'}</p></div>
            </div>

            <SectionTitle>2. Synthèse</SectionTitle>
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Revenus</p>
                <p className="text-xl font-bold">{formatCurrency(data.summary?.totalRevenue ?? 0)}</p>
              </div>
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Occupation</p>
                <p className="text-xl font-bold">{data.summary?.occupancyRate ?? 0}%</p>
              </div>
              <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
                <p className="text-xs uppercase text-gray-500 font-bold mb-2">Unités</p>
                <p className="text-xl font-bold">{data.summary?.totalUnits ?? 0}</p>
              </div>
            </div>

            <SectionTitle>3. Étages</SectionTitle>
            <table className="w-full border-collapse border border-gray-300 text-xs">
              <thead className="bg-gray-100"><tr><th className="border border-gray-300 px-2 py-1.5 text-left">Nom</th><th className="border border-gray-300 px-2 py-1.5 text-center">Numéro</th><th className="border border-gray-300 px-2 py-1.5 text-right">Unités</th></tr></thead>
              <tbody>
                {(data.floors ?? []).map((floor: any) => (
                  <tr key={`${floor.number}-${floor.name}`}>
                    <td className="border border-gray-300 px-2 py-1.5">{floor.name}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-center">{floor.number}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right">{floor.units}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <div className="mt-12 text-center text-xs text-gray-400 border-t border-gray-200 pt-4">
          Document généré par {agency?.name ?? 'AGENCE PLUS'} — Ce document est confidentiel.
        </div>
      </div>
    );
  }
);

ReportsPrintSheet.displayName = 'ReportsPrintSheet';
