import React from 'react';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Contract, Agency } from '@/types';

interface ContractPrintProps {
  contract: Contract;
  agency?: Agency;
}

export const ContractPrint = React.forwardRef<HTMLDivElement, ContractPrintProps>(
  ({ contract, agency }, ref) => {
    const { tenant, owner, property, unit, startDate, endDate, rentAmount, chargesAmount, depositAmount, totalAmount } = contract;
    const propertyName = property ? property.name : unit?.name;
    const propertyAddress = property ? property.address : (unit?.building?.name || 'Adresse non spécifiée');

    return (
      <div ref={ref} className="p-8 max-w-4xl mx-auto bg-white text-black text-sm" style={{ fontFamily: 'Times New Roman, serif', lineHeight: '1.5' }}>
        {agency && (
          <div className="text-center mb-4 pb-2">
            <h2 className="text-xl font-bold uppercase">{agency.name}</h2>
            {agency.email && <p className="text-xs text-gray-600">{agency.email}</p>}
            {agency.phone && <p className="text-xs text-gray-600">{agency.phone}</p>}
          </div>
        )}
        <div className="text-center mb-8 border-b-2 border-black pb-4">
          <h1 className="text-2xl font-bold uppercase tracking-widest">Contrat de Bail d'Habitation</h1>
          <p className="text-gray-600 mt-2">Soumis aux dispositions légales en vigueur</p>
          <p className="text-gray-600 font-mono text-xs mt-1">Réf: {contract.reference}</p>
        </div>

        <section className="mb-6">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-3 uppercase bg-gray-100 p-1">1. Désignation des parties</h2>
          <div className="space-y-4">
            <div>
              <p className="font-bold underline">Le Bailleur (Propriétaire) :</p>
              {owner ? (
                <p>{owner.firstName} {owner.lastName}</p>
              ) : (
                <p>Nom du propriétaire non renseigné dans le système.</p>
              )}
            </div>
            <div>
              <p className="font-bold underline">Le Preneur (Locataire) :</p>
              <p>{tenant.firstName} {tenant.lastName}</p>
              <p>Téléphone: {tenant.phone}</p>
            </div>
          </div>
          <p className="mt-4 italic">Il a été convenu et arrêté ce qui suit : le Bailleur loue au Preneur les locaux désignés ci-après.</p>
        </section>

        <section className="mb-6">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-3 uppercase bg-gray-100 p-1">2. Objet du contrat</h2>
          <p>Le présent contrat a pour objet la location du bien immobilier suivant :</p>
          <ul className="list-disc ml-6 mt-2">
            <li><strong>Désignation :</strong> {propertyName}</li>
            <li><strong>Adresse / Localisation :</strong> {propertyAddress}</li>
            <li><strong>Type :</strong> {contract.type}</li>
          </ul>
        </section>

        <section className="mb-6">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-3 uppercase bg-gray-100 p-1">3. Durée du contrat</h2>
          <p>Le présent bail est consenti et accepté pour une durée déterminée, commençant à courir le <strong>{formatDate(startDate)}</strong> pour se terminer le <strong>{formatDate(endDate)}</strong>.</p>
          <p className="mt-2">À l'expiration de ce délai, et à défaut de congé donné par l'une des parties dans les délais légaux, le bail sera reconduit tacitement.</p>
        </section>

        <section className="mb-6">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-3 uppercase bg-gray-100 p-1">4. Conditions financières</h2>
          
          <div className="mb-4">
            <h3 className="font-bold underline mb-1">4.1 Loyer et Charges</h3>
            <p>Le présent bail est consenti et accepté moyennant un loyer mensuel fixé de la manière suivante :</p>
            <table className="w-full mt-2 border-collapse border border-black mb-2">
              <tbody>
                <tr>
                  <td className="border border-black p-2 w-1/2">Loyer principal mensuel :</td>
                  <td className="border border-black p-2 font-bold text-right">{formatCurrency(rentAmount)}</td>
                </tr>
                <tr>
                  <td className="border border-black p-2">Provisions sur charges :</td>
                  <td className="border border-black p-2 font-bold text-right">{formatCurrency(chargesAmount)}</td>
                </tr>
                <tr className="bg-gray-100">
                  <td className="border border-black p-2 font-bold uppercase">Total Mensuel à Payer :</td>
                  <td className="border border-black p-2 font-bold text-right text-lg">{formatCurrency(totalAmount)}</td>
                </tr>
              </tbody>
            </table>
            <p>Le loyer est payable d'avance et au plus tard le 05 de chaque mois.</p>
          </div>

          <div>
            <h3 className="font-bold underline mb-1">4.2 Dépôt de garantie</h3>
            <p>À titre de garantie de l'entière exécution de ses obligations, le Preneur verse ce jour au Bailleur la somme de <strong>{formatCurrency(depositAmount)}</strong>.</p>
            <p className="text-xs text-gray-600 mt-1">Cette somme ne sera pas productive d'intérêts et sera restituée au Preneur en fin de bail, déduction faite des éventuelles sommes restant dues ou des réparations locatives nécessaires.</p>
          </div>
        </section>

        <section className="mb-6">
          <h2 className="text-lg font-bold border-b border-gray-300 mb-3 uppercase bg-gray-100 p-1">5. Obligations générales</h2>
          <ul className="list-disc ml-6 text-sm space-y-2">
            <li>Le Preneur s'engage à user paisiblement des locaux loués suivant la destination prévue au contrat.</li>
            <li>Le Preneur prendra les lieux dans l'état où ils se trouvent lors de l'entrée en jouissance.</li>
            <li>Il est formellement interdit de sous-louer le bien sans l'accord écrit et préalable du Bailleur.</li>
            <li>Le Preneur s'engage à laisser exécuter sans indemnité les travaux nécessaires à l'entretien du bien.</li>
          </ul>
        </section>

        <div className="mt-12 pt-8 border-t border-black break-inside-avoid">
          <p className="mb-8">Fait en deux exemplaires originaux, le {formatDate(new Date().toISOString())}.</p>
          <div className="flex justify-between w-full mt-4">
            <div className="text-center w-1/2">
              <p className="font-bold mb-16">Le Bailleur (ou son mandataire)</p>
              <p className="text-xs text-gray-400">Signature précédée de la mention "Lu et approuvé"</p>
            </div>
            <div className="text-center w-1/2">
              <p className="font-bold mb-16">Le Preneur</p>
              <p className="text-xs text-gray-400">Signature précédée de la mention "Lu et approuvé"</p>
            </div>
          </div>
        </div>
        <div className="text-center text-xs text-gray-400 mt-8 pt-4 border-t border-gray-200">
          Document généré par {agency?.name ?? 'AGENCE PLUS'}
        </div>
      </div>
    );
  }
);

ContractPrint.displayName = 'ContractPrint';
