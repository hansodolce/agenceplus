import React from 'react';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Tenant, Contract, Payment } from '@/types';

interface TenantProfilePrintProps {
  tenant: Tenant;
  contracts: Contract[];
  payments: Payment[];
}

export const TenantProfilePrint = React.forwardRef<HTMLDivElement, TenantProfilePrintProps>(
  ({ tenant, contracts, payments }, ref) => {
    return (
      <div ref={ref} className="p-8 max-w-4xl mx-auto bg-white text-black text-sm" style={{ fontFamily: 'Arial, sans-serif' }}>
        <div className="flex justify-between items-end border-b-2 border-black pb-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold uppercase">Dossier Locataire</h1>
            <p className="text-gray-500 mt-1">Édité le {formatDate(new Date().toISOString())}</p>
          </div>
          <div className="text-right">
            <p className="font-bold">Réf. Locataire: {tenant.id.substring(0, 8).toUpperCase()}</p>
            <p className="text-gray-500">Créé le {formatDate(tenant.createdAt)}</p>
          </div>
        </div>

        <section className="mb-8">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-4 pb-1 uppercase">1. Informations Personnelles</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Nom Complet</p>
              <p className="font-bold text-base">{tenant.firstName} {tenant.lastName}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Téléphone</p>
              <p className="font-bold text-base">{tenant.phone}</p>
              {tenant.secondaryPhone && <p className="text-gray-600">{tenant.secondaryPhone}</p>}
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Email</p>
              <p className="font-bold text-base">{tenant.email || 'Non renseigné'}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Pièce d'identité (CIN)</p>
              <p className="font-bold text-base">{tenant.cin || 'Non renseigné'}</p>
            </div>
            <div className="col-span-2">
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Adresse (actuelle)</p>
              <p className="font-bold text-base">{tenant.address || 'Non renseignée'}</p>
            </div>
          </div>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-4 pb-1 uppercase">2. Informations Professionnelles</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Profession</p>
              <p className="font-bold text-base">{tenant.profession || 'Non renseignée'}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Employeur</p>
              <p className="font-bold text-base">{tenant.employer || 'Non renseigné'}</p>
            </div>
            <div className="col-span-2">
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Contact d'urgence</p>
              <p className="font-bold text-base">
                {tenant.emergencyName || 'Non renseigné'} 
                {tenant.emergencyPhone && ` - ${tenant.emergencyPhone}`}
              </p>
            </div>
          </div>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-4 pb-1 uppercase">3. Historique des Contrats</h2>
          {contracts.length === 0 ? (
            <p className="text-gray-500 italic">Aucun contrat enregistré.</p>
          ) : (
            <table className="w-full border-collapse border border-gray-300">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border border-gray-300 px-3 py-2 text-left">Référence</th>
                  <th className="border border-gray-300 px-3 py-2 text-left">Bien loué</th>
                  <th className="border border-gray-300 px-3 py-2 text-center">Période</th>
                  <th className="border border-gray-300 px-3 py-2 text-right">Loyer mensuel</th>
                  <th className="border border-gray-300 px-3 py-2 text-center">Statut</th>
                </tr>
              </thead>
              <tbody>
                {contracts.map(contract => (
                  <tr key={contract.id}>
                    <td className="border border-gray-300 px-3 py-2 font-medium">{contract.reference}</td>
                    <td className="border border-gray-300 px-3 py-2">
                      {contract.property?.name ?? contract.unit?.name ?? '—'}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-center text-xs">
                      {formatDate(contract.startDate)} au {formatDate(contract.endDate)}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right">{formatCurrency(contract.totalAmount)}</td>
                    <td className="border border-gray-300 px-3 py-2 text-center">{contract.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="mb-8 break-inside-avoid">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-4 pb-1 uppercase">4. Historique des Paiements (Récents)</h2>
          {payments.length === 0 ? (
            <p className="text-gray-500 italic">Aucun paiement enregistré.</p>
          ) : (
            <table className="w-full border-collapse border border-gray-300">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border border-gray-300 px-3 py-2 text-left">Date</th>
                  <th className="border border-gray-300 px-3 py-2 text-left">Référence Contrat</th>
                  <th className="border border-gray-300 px-3 py-2 text-center">Méthode</th>
                  <th className="border border-gray-300 px-3 py-2 text-right">Montant Payé</th>
                </tr>
              </thead>
              <tbody>
                {payments.slice(0, 15).map(payment => (
                  <tr key={payment.id}>
                    <td className="border border-gray-300 px-3 py-2">{formatDate(payment.paymentDate)}</td>
                    <td className="border border-gray-300 px-3 py-2 font-medium">{payment.contract.reference}</td>
                    <td className="border border-gray-300 px-3 py-2 text-center">{payment.method}</td>
                    <td className="border border-gray-300 px-3 py-2 text-right font-bold text-green-700">{formatCurrency(payment.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {payments.length > 15 && (
             <p className="text-xs text-gray-500 mt-2 italic">* Seuls les 15 derniers paiements sont affichés sur cet extrait.</p>
          )}
        </section>

        <div className="mt-16 text-center text-xs text-gray-400 border-t border-gray-200 pt-4">
          Document confidentiel - Usage interne ou remise au locataire uniquement.
        </div>
      </div>
    );
  }
);

TenantProfilePrint.displayName = 'TenantProfilePrint';
