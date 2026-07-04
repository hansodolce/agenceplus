import React from 'react';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Rent, Agency } from '@/types';

interface RentReceiptPrintProps {
  rent: Rent;
  agency?: Agency;
}

export const RentReceiptPrint = React.forwardRef<HTMLDivElement, RentReceiptPrintProps>(
  ({ rent, agency }, ref) => {
    const { contract } = rent;
    const propertyName = contract.property ? contract.property.name : contract.unit?.name;
    const isPaid = rent.status === 'PAID';

    return (
      <div ref={ref} className="p-8 max-w-3xl mx-auto bg-white text-black flex flex-col min-h-[267mm]" style={{ fontFamily: 'Arial, sans-serif', fontSize: '13px' }}>
        <div>
          <div className="flex justify-between items-start border-b-2 border-black pb-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold uppercase tracking-wider text-gray-800">Quittance de Loyer</h1>
              <p className="text-xs mt-1 text-gray-500">Document généré le {formatDate(new Date().toISOString())}</p>
            </div>
            <div className="text-right">
              <h2 className="font-bold text-base">{agency?.name ?? 'AGENCE PLUS'}</h2>
              {agency?.email && <p className="text-xs text-gray-600">{agency.email}</p>}
              {agency?.phone && <p className="text-xs text-gray-600">{agency.phone}</p>}
              <div className="mt-1 text-xs text-gray-500">
                <p>Réf. Quittance: {rent.id.substring(0, 8).toUpperCase()}</p>
                <p>Réf. Contrat: {contract.reference}</p>
              </div>
            </div>
          </div>

          <div className="flex justify-between mb-6">
            <div className="w-1/2 pr-4">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Locataire</h3>
              <p className="font-bold text-base">{contract.tenant.firstName} {contract.tenant.lastName}</p>
              <p className="text-sm text-gray-600">{contract.tenant.phone}</p>
            </div>
            <div className="w-1/2 pl-4 border-l border-gray-200">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Bien loué</h3>
              <p className="font-bold text-base">{propertyName}</p>
              {contract.unit?.building && <p className="text-sm text-gray-600">{contract.unit.building.name}</p>}
            </div>
          </div>

          <div className="bg-gray-50 border border-gray-200 p-4 rounded mb-6">
            <h3 className="text-center font-bold mb-2">Période concernée</h3>
            <p className="text-center text-gray-700">Échéance du <strong>{formatDate(rent.dueDate)}</strong></p>
            {rent.paidAt && (
              <p className="text-center text-gray-700 mt-1">
                Payé le <strong>{formatDate(rent.paidAt)}</strong>
              </p>
            )}
          </div>

          <table className="w-full mb-4 border-collapse">
            <thead>
              <tr className="border-b-2 border-black text-left">
                <th className="py-3 px-2 uppercase text-sm">Description</th>
                <th className="py-3 px-2 text-right uppercase text-sm">Montant</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-gray-200">
                <td className="py-3 px-2">Montant du loyer et charges (Total dû)</td>
                <td className="py-3 px-2 text-right font-medium">{formatCurrency(rent.amountDue)}</td>
              </tr>
              {rent.lateFee > 0 && (
                <tr className="border-b border-gray-200">
                  <td className="py-3 px-2 text-red-600">Pénalités de retard</td>
                  <td className="py-3 px-2 text-right font-medium text-red-600">{formatCurrency(rent.lateFee)}</td>
                </tr>
              )}
              <tr className="bg-gray-50 border-b-2 border-black">
                <td className="py-3 px-2 font-bold uppercase">Total Payé</td>
                <td className="py-3 px-2 text-right font-bold text-green-700">{formatCurrency(rent.amountPaid)}</td>
              </tr>
              <tr>
                <td className="py-3 px-2 font-bold text-gray-500 uppercase">Reste à payer</td>
                <td className="py-3 px-2 text-right font-bold text-gray-500">{formatCurrency(Math.max(0, rent.amountDue + rent.lateFee - rent.amountPaid))}</td>
              </tr>
            </tbody>
          </table>

          {isPaid ? (
            <div className="text-center py-3 border-2 border-green-600 text-green-700 font-bold uppercase tracking-widest rounded rotate-[-2deg] my-5 mx-auto w-1/2">
              Payé
            </div>
          ) : (
            <div className="text-center py-3 border-2 border-red-600 text-red-700 font-bold uppercase tracking-widest rounded rotate-[-2deg] my-5 mx-auto w-1/2">
              Impayé ou Partiel
            </div>
          )}

          <div className="text-sm text-gray-600 mt-6 text-center leading-snug">
            <p>Cette quittance annule tous les reçus qui auraient pu être donnés pour acompte versé sur le présent terme.</p>
            <p className="mt-2 italic">Le paiement de la présente n'emporte pas présomption de paiement des termes antérieurs.</p>
          </div>
        </div>

        <div className="mt-auto">
          <div className="flex justify-end mb-8">
            <div className="text-center">
              <p className="font-bold">Pour l'Agence,</p>
              <p className="mt-10 text-sm text-gray-400">Signature et Cachet</p>
            </div>
          </div>
          <div className="text-center text-xs text-gray-400 pt-3 border-t border-gray-200">
            Document généré par {agency?.name ?? 'AGENCE PLUS'}
          </div>
        </div>
      </div>
    );
  }
);

RentReceiptPrint.displayName = 'RentReceiptPrint';
