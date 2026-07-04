import React from 'react';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Agency } from '@/types';

interface RentCertificatePrintProps {
  tenantName: string;
  propertyName: string;
  propertyAddress: string;
  period: { start: string; end: string };
  totalPaid: number;
  contractRef: string;
  ownerName: string;
  agency?: Agency;
}

export const RentCertificatePrint = React.forwardRef<HTMLDivElement, RentCertificatePrintProps>(
  ({ tenantName, propertyName, propertyAddress, period, totalPaid, contractRef, ownerName, agency }, ref) => {
    return (
      <div ref={ref} className="p-8 max-w-3xl mx-auto bg-white text-black text-sm" style={{ fontFamily: 'Arial, sans-serif' }}>
        <div className="flex justify-between items-end border-b-2 border-black pb-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold uppercase">Attestation de Loyer</h1>
            <p className="text-gray-500 text-xs mt-1">Éditée le {formatDate(new Date().toISOString())}</p>
          </div>
          <div className="text-right">
            <h2 className="font-bold">{agency?.name ?? 'AGENCE PLUS'}</h2>
            {agency?.email && <p className="text-xs text-gray-600">{agency.email}</p>}
            {agency?.phone && <p className="text-xs text-gray-600">{agency.phone}</p>}
            {agency?.address && <p className="text-xs text-gray-600">{agency.address}</p>}
          </div>
        </div>

        <p className="mb-6 leading-relaxed">
          Je soussigné(e), <strong>{ownerName}</strong>, propriétaire du bien situé au
          {' '}<strong>{propertyAddress}</strong>, et/ou <strong>{agency?.name ?? 'AGENCE PLUS'}</strong>,
          agence de gestion locative, certifie par la présente que :
        </p>

        <div className="bg-gray-50 border border-gray-200 p-4 rounded mb-6">
          <h3 className="font-bold mb-3">Locataire</h3>
          <p className="text-lg font-bold">{tenantName}</p>
        </div>

        <div className="bg-gray-50 border border-gray-200 p-4 rounded mb-6">
          <h3 className="font-bold mb-3">Bien loué</h3>
          <p className="font-medium">{propertyName}</p>
          <p className="text-gray-600">{propertyAddress}</p>
          <p className="text-gray-600 mt-1">Réf. Contrat : {contractRef}</p>
        </div>

        <div className="bg-gray-50 border border-gray-200 p-4 rounded mb-6">
          <h3 className="font-bold mb-3">Période</h3>
          <p>Du <strong>{formatDate(period.start)}</strong> au <strong>{formatDate(period.end)}</strong></p>
        </div>

        <table className="w-full border-collapse border border-gray-300 mb-6">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 px-4 py-3 text-left font-bold uppercase">Désignation</th>
              <th className="border border-gray-300 px-4 py-3 text-right font-bold uppercase">Montant</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-gray-300 px-4 py-3">Total des loyers et charges payés sur la période</td>
              <td className="border border-gray-300 px-4 py-3 text-right font-bold">{formatCurrency(totalPaid)}</td>
            </tr>
          </tbody>
        </table>

        <p className="text-sm text-gray-600 mb-6">
          La présente attestation est délivrée au locataire pour servir et valoir ce que de droit,
          notamment pour la déclaration fiscale et/ou l'obtention d'aides au logement.
        </p>

        <div className="flex justify-end mb-8">
          <div className="text-center">
            <p className="font-bold mb-1">Fait à {agency?.city ?? '—'}, le {formatDate(new Date().toISOString())}</p>
            <p className="mt-10 text-sm text-gray-400">Signature et Cachet</p>
          </div>
        </div>
        <div className="text-center text-xs text-gray-400 pt-3 border-t border-gray-200">
          Document généré par {agency?.name ?? 'AGENCE PLUS'} — Ce document est confidentiel.
        </div>
      </div>
    );
  }
);

RentCertificatePrint.displayName = 'RentCertificatePrint';
