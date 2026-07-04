import React from 'react';
import { formatDate } from '@/lib/utils';
import type { Building, Unit, Agency } from '@/types';

interface BuildingPrintProps {
  building: Building;
  units: Partial<Unit>[];
  agency?: Agency;
}

export const BuildingPrint = React.forwardRef<HTMLDivElement, BuildingPrintProps>(
  ({ building, units, agency }, ref) => {
    return (
      <div ref={ref} className="p-8 max-w-4xl mx-auto bg-white text-black text-sm" style={{ fontFamily: 'Arial, sans-serif' }}>
        <div className="flex justify-between items-end border-b-2 border-black pb-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold uppercase">Fiche d'Immeuble</h1>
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
              <p className="font-bold text-base">{building.name}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Adresse</p>
              <p className="font-bold text-base">{building.address}</p>
              {building.city && <p className="text-gray-600">{building.city}</p>}
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Nombre d'étages</p>
              <p className="font-bold text-base">{building.totalFloors ?? '—'}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Nombre d'unités</p>
              <p className="font-bold text-base">{building.totalUnits ?? units.length}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Date de création</p>
              <p className="font-bold text-base">{formatDate(building.createdAt)}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Propriétaire</p>
              <p className="font-bold text-base">
                {building.owner ? `${building.owner.firstName} ${building.owner.lastName}` : '—'}
              </p>
            </div>
          </div>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-4 pb-1 uppercase">2. Liste des Unités</h2>
          {units.length === 0 ? (
            <p className="text-gray-500 italic">Aucune unité enregistrée.</p>
          ) : (
            <table className="w-full border-collapse border border-gray-300">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border border-gray-300 px-3 py-2 text-left">Nom</th>
                  <th className="border border-gray-300 px-3 py-2 text-left">Type</th>
                  <th className="border border-gray-300 px-3 py-2 text-right">Loyer</th>
                  <th className="border border-gray-300 px-3 py-2 text-center">Statut</th>
                </tr>
              </thead>
              <tbody>
                {units.map((unit) => (
                  <tr key={unit.id}>
                    <td className="border border-gray-300 px-3 py-2 font-medium">{unit.name}</td>
                    <td className="border border-gray-300 px-3 py-2">{unit.type}</td>
                    <td className="border border-gray-300 px-3 py-2 text-right">
                      {unit.rentAmount ? `${unit.rentAmount.toLocaleString()} FCFA` : '—'}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-center">{unit.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <div className="text-center text-xs text-gray-400 mt-8 pt-4 border-t border-gray-200">
          Document généré par {agency?.name ?? 'AGENCE PLUS'} — Ce document est confidentiel.
        </div>
      </div>
    );
  }
);

BuildingPrint.displayName = 'BuildingPrint';
