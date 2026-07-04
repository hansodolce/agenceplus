import React from 'react';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Property, Agency } from '@/types';

interface PropertyPrintProps {
  property: Property;
  agency?: Agency;
}

export const PropertyPrint = React.forwardRef<HTMLDivElement, PropertyPrintProps>(
  ({ property, agency }, ref) => {
    const totalCharges = (property.charges ?? []).reduce((sum, c) => sum + (c.amount || 0), 0);

    return (
      <div ref={ref} className="p-8 max-w-4xl mx-auto bg-white text-black text-sm" style={{ fontFamily: 'Arial, sans-serif' }}>
        <div className="flex justify-between items-end border-b-2 border-black pb-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold uppercase">Fiche de Bien</h1>
            <p className="text-gray-500 mt-1">Édité le {formatDate(new Date().toISOString())}</p>
          </div>
          <div className="text-right">
            <h2 className="font-bold">{agency?.name ?? 'AGENCE PLUS'}</h2>
            {agency?.email && <p className="text-xs text-gray-600">{agency.email}</p>}
            {agency?.phone && <p className="text-xs text-gray-600">{agency.phone}</p>}
          </div>
        </div>

        <section className="mb-8">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-4 pb-1 uppercase">1. Informations Générales</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Nom</p>
              <p className="font-bold text-base">{property.name}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Type</p>
              <p className="font-bold text-base">{property.type}</p>
            </div>
            <div className="col-span-2">
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Adresse</p>
              <p className="font-bold text-base">{property.address}</p>
              {property.city && <p className="text-gray-600">{property.city}</p>}
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Propriétaire</p>
              <p className="font-bold text-base">
                {property.owner ? `${property.owner.firstName} ${property.owner.lastName}` : '—'}
              </p>
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Statut</p>
              <p className="font-bold text-base">{property.status}</p>
            </div>
            {property.size && (
              <div>
                <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Superficie</p>
                <p className="font-bold text-base">{property.size} m²</p>
              </div>
            )}
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Date de création</p>
              <p className="font-bold text-base">{formatDate(property.createdAt)}</p>
            </div>
          </div>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-4 pb-1 uppercase">2. Informations Financières</h2>
          <table className="w-full border-collapse border border-gray-300">
            <tbody>
              <tr>
                <td className="border border-gray-300 px-4 py-3 font-medium">Loyer mensuel</td>
                <td className="border border-gray-300 px-4 py-3 text-right font-bold">
                  {property.rentAmount ? formatCurrency(property.rentAmount) : '—'}
                </td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-4 py-3 font-medium">Total charges</td>
                <td className="border border-gray-300 px-4 py-3 text-right font-bold">
                  {totalCharges > 0 ? formatCurrency(totalCharges) : '—'}
                </td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-4 py-3 font-bold uppercase">Total mensuel</td>
                <td className="border border-gray-300 px-4 py-3 text-right font-bold">
                  {formatCurrency((property.rentAmount ?? 0) + totalCharges)}
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        {(property.charges ?? []).length > 0 && (
          <section className="mb-8">
            <h2 className="text-lg font-bold border-b border-gray-300 mb-4 pb-1 uppercase">3. Détail des Charges</h2>
            <table className="w-full border-collapse border border-gray-300">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border border-gray-300 px-3 py-2 text-left">Nom</th>
                  <th className="border border-gray-300 px-3 py-2 text-left">Type</th>
                  <th className="border border-gray-300 px-3 py-2 text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                {(property.charges ?? []).map((charge, idx) => (
                  <tr key={charge.id ?? idx}>
                    <td className="border border-gray-300 px-3 py-2">{charge.name}</td>
                    <td className="border border-gray-300 px-3 py-2">{charge.type}</td>
                    <td className="border border-gray-300 px-3 py-2 text-right">{formatCurrency(charge.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <div className="text-center text-xs text-gray-400 mt-8 pt-4 border-t border-gray-200">
          Document généré par {agency?.name ?? 'AGENCE PLUS'} — Ce document est confidentiel.
        </div>
      </div>
    );
  }
);

PropertyPrint.displayName = 'PropertyPrint';
