import React from 'react';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Owner, Property, Building, Contract, Agency } from '@/types';

interface OwnerStatementPrintProps {
  owner: Owner;
  properties: Property[];
  buildings: Building[];
  activeContracts: Contract[];
  stats: any;
  startDate?: string;
  endDate?: string;
  agency?: Agency;
}

export const OwnerStatementPrint = React.forwardRef<HTMLDivElement, OwnerStatementPrintProps>(
  ({ owner, properties, buildings, activeContracts, stats, startDate, endDate, agency }, ref) => {
    return (
      <div ref={ref} className="p-8 max-w-4xl mx-auto bg-white text-black text-sm" style={{ fontFamily: 'Arial, sans-serif' }}>
        <div className="flex justify-between items-end border-b-2 border-black pb-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold uppercase">Dossier Propriétaire</h1>
            <p className="text-gray-500 mt-1">Édité le {formatDate(new Date().toISOString())}</p>
          </div>
          <div className="text-right">
            <h2 className="font-bold text-lg">{agency?.name ?? 'AGENCE PLUS'}</h2>
            {agency?.email && <p className="text-sm text-gray-600">{agency.email}</p>}
            {agency?.phone && <p className="text-sm text-gray-600">{agency.phone}</p>}
          </div>
        </div>

        <section className="mb-8">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-4 pb-1 uppercase">1. Informations Propriétaire</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Nom Complet</p>
              <p className="font-bold text-base">{owner.firstName} {owner.lastName}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Téléphone</p>
              <p className="font-bold text-base">{owner.phone}</p>
              {owner.secondaryPhone && <p className="text-gray-600">{owner.secondaryPhone}</p>}
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Email</p>
              <p className="font-bold text-base">{owner.email || 'Non renseigné'}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Pièce d'identité (CIN)</p>
              <p className="font-bold text-base">{owner.cin || 'Non renseigné'}</p>
            </div>
            <div className="col-span-2">
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Adresse</p>
              <p className="font-bold text-base">{owner.address || 'Non renseignée'}</p>
            </div>
          </div>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-4 pb-1 uppercase">2. Bilan de Gestion</h2>
          <p className="text-gray-500 text-xs mb-4">
            Période du <strong>{startDate ? formatDate(startDate) : '…'}</strong> au <strong>{endDate ? formatDate(endDate) : '…'}</strong>
          </p>
          <div className="grid grid-cols-3 gap-4">
            <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
              <p className="text-xs uppercase text-gray-500 font-bold mb-2">Total Loyers Perçus</p>
              <p className="text-xl font-bold">{formatCurrency(stats?.totalRents ?? 0)}</p>
            </div>
            <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center">
              <p className="text-xs uppercase text-gray-500 font-bold mb-2">Commissions / Frais</p>
              <p className="text-xl font-bold text-red-600">{formatCurrency(stats?.totalCommissions ?? 0)}</p>
            </div>
            <div className="border border-gray-300 p-4 rounded bg-gray-50 text-center border-l-4 border-l-green-600">
              <p className="text-xs uppercase text-gray-500 font-bold mb-2">Net Propriétaire</p>
              <p className="text-xl font-bold text-green-700">{formatCurrency(stats?.netAmount ?? 0)}</p>
            </div>
          </div>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-4 pb-1 uppercase">3. Patrimoine Immobilier</h2>
          
          {buildings.length > 0 && (
            <div className="mb-6">
              <h3 className="font-bold underline mb-2">Immeubles</h3>
              <table className="w-full border-collapse border border-gray-300 text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="border border-gray-300 px-3 py-2 text-left">Nom de l'immeuble</th>
                    <th className="border border-gray-300 px-3 py-2 text-left">Adresse</th>
                    <th className="border border-gray-300 px-3 py-2 text-center">Nombre d'unités</th>
                  </tr>
                </thead>
                <tbody>
                  {buildings.map(b => (
                    <tr key={b.id}>
                      <td className="border border-gray-300 px-3 py-2 font-medium">{b.name}</td>
                      <td className="border border-gray-300 px-3 py-2">{b.address}</td>
                      <td className="border border-gray-300 px-3 py-2 text-center">{b.totalUnits}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {properties.length > 0 && (
            <div>
              <h3 className="font-bold underline mb-2">Biens isolés (Propriétés)</h3>
              <table className="w-full border-collapse border border-gray-300 text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="border border-gray-300 px-3 py-2 text-left">Nom / Type</th>
                    <th className="border border-gray-300 px-3 py-2 text-left">Adresse</th>
                    <th className="border border-gray-300 px-3 py-2 text-right">Loyer de base</th>
                  </tr>
                </thead>
                <tbody>
                  {properties.map(p => (
                    <tr key={p.id}>
                      <td className="border border-gray-300 px-3 py-2 font-medium">{p.name} <span className="text-xs text-gray-500">({p.type})</span></td>
                      <td className="border border-gray-300 px-3 py-2">{p.address}</td>
                      <td className="border border-gray-300 px-3 py-2 text-right">{formatCurrency(p.rentAmount ?? 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {buildings.length === 0 && properties.length === 0 && (
             <p className="text-gray-500 italic">Aucun patrimoine enregistré.</p>
          )}
        </section>

        <section className="mb-8 break-inside-avoid">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-4 pb-1 uppercase">4. Contrats de Location Actifs</h2>
          {activeContracts.length === 0 ? (
            <p className="text-gray-500 italic">Aucun contrat actif en ce moment.</p>
          ) : (
            <table className="w-full border-collapse border border-gray-300 text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border border-gray-300 px-3 py-2 text-left">Bien</th>
                  <th className="border border-gray-300 px-3 py-2 text-left">Locataire</th>
                  <th className="border border-gray-300 px-3 py-2 text-center">Début</th>
                  <th className="border border-gray-300 px-3 py-2 text-right">Montant (Loyer+Charges)</th>
                </tr>
              </thead>
              <tbody>
                {activeContracts.map(contract => (
                  <tr key={contract.id}>
                    <td className="border border-gray-300 px-3 py-2">
                       {contract.property?.name ?? contract.unit?.name ?? '—'}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 font-medium">
                      {contract.tenant.firstName} {contract.tenant.lastName}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-center text-xs">
                      {formatDate(contract.startDate)}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right font-bold">{formatCurrency(contract.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <div className="mt-16 text-center text-xs text-gray-400 border-t border-gray-200 pt-4">
          Document généré par {agency?.name ?? 'AGENCE PLUS'} — Ce rapport est confidentiel.
        </div>
      </div>
    );
  }
);

OwnerStatementPrint.displayName = 'OwnerStatementPrint';
