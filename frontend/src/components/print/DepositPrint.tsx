import React from 'react';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Agency } from '@/types';

interface DepositPrintProps {
  reference: string;
  tenant: { firstName: string; lastName: string };
  propertyOrUnit: string;
  depositAmount: number;
  depositRefundAmount?: number | null;
  depositDeductions?: number | null;
  depositStatus: string;
  agency?: Agency;
  createdAt?: string;
}

export const DepositPrint = React.forwardRef<HTMLDivElement, DepositPrintProps>(
  ({ reference, tenant, propertyOrUnit, depositAmount, depositRefundAmount, depositDeductions, depositStatus, agency, createdAt }, ref) => {
    return (
      <div ref={ref} className="p-8 max-w-3xl mx-auto bg-white text-black text-sm" style={{ fontFamily: 'Arial, sans-serif' }}>
        <div className="flex justify-between items-end border-b-2 border-black pb-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold uppercase">Dépôt de Garantie</h1>
            <p className="text-gray-500 text-xs mt-1">Édité le {formatDate(new Date().toISOString())}</p>
          </div>
          <div className="text-right">
            <h2 className="font-bold">{agency?.name ?? 'AGENCE PLUS'}</h2>
            {agency?.email && <p className="text-xs text-gray-600">{agency.email}</p>}
            {agency?.phone && <p className="text-xs text-gray-600">{agency.phone}</p>}
          </div>
        </div>

        <section className="mb-6">
          <h2 className="text-base font-bold border-b border-gray-300 mb-3 pb-1 uppercase">1. Information</h2>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1">
            <p><span className="text-gray-500">Contrat :</span> <strong>{reference}</strong></p>
            <p><span className="text-gray-500">Date :</span> {createdAt ? formatDate(createdAt) : '—'}</p>
            <p><span className="text-gray-500">Locataire :</span> <strong>{tenant.firstName} {tenant.lastName}</strong></p>
            <p><span className="text-gray-500">Bien :</span> {propertyOrUnit}</p>
          </div>
        </section>

        <section className="mb-6">
          <h2 className="text-base font-bold border-b border-gray-300 mb-3 pb-1 uppercase">2. Montants</h2>
          <table className="w-full border-collapse border border-gray-300 text-sm">
            <tbody>
              <tr>
                <td className="border border-gray-300 px-4 py-3 font-medium">Montant de la caution</td>
                <td className="border border-gray-300 px-4 py-3 text-right font-bold">{formatCurrency(depositAmount)}</td>
              </tr>
              {(depositRefundAmount ?? 0) > 0 && (
                <tr>
                  <td className="border border-gray-300 px-4 py-3 font-medium">Montant restitué</td>
                  <td className="border border-gray-300 px-4 py-3 text-right text-green-600">- {formatCurrency(depositRefundAmount!)}</td>
                </tr>
              )}
              {(depositDeductions ?? 0) > 0 && (
                <tr>
                  <td className="border border-gray-300 px-4 py-3 font-medium">Retenues</td>
                  <td className="border border-gray-300 px-4 py-3 text-right text-red-600">- {formatCurrency(depositDeductions!)}</td>
                </tr>
              )}
              <tr className="bg-gray-50 font-bold">
                <td className="border border-gray-300 px-4 py-3">Solde</td>
                <td className="border border-gray-300 px-4 py-3 text-right">
                  {formatCurrency(depositAmount - (depositRefundAmount ?? 0) - (depositDeductions ?? 0))}
                </td>
              </tr>
            </tbody>
          </table>
          <p className="mt-2 text-xs text-gray-500">
            Statut : {depositStatus === 'REFUNDED' ? 'Restituée' : depositStatus === 'PARTIALLY_REFUNDED' ? 'Restitution partielle' : 'Conservée'}
          </p>
        </section>

        <div className="mt-10 text-center text-xs text-gray-400 border-t border-gray-200 pt-3">
          Document généré par {agency?.name ?? 'AGENCE PLUS'} — Ce document est confidentiel.
        </div>
      </div>
    );
  }
);

DepositPrint.displayName = 'DepositPrint';
