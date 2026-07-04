import React from 'react';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Agency } from '@/types';

interface SettlementLineItem {
  id: string;
  receiptNumber?: string;
  paymentDate: string;
  amount: number;
  commissionAmount: number;
  ownerAmount: number;
  tenant: { firstName: string; lastName: string };
  contract: { reference: string };
}

interface SettlementExpense {
  id: string;
  description?: string;
  category: string;
  amount: number;
  date: string;
}

interface SettlementMaintenance {
  id: string;
  title: string;
  cost: number;
  createdAt: string;
}

interface SettlementPrintProps {
  settlement: {
    id: string;
    periodStart: string;
    periodEnd: string;
    totalRents: number;
    totalCommissions: number;
    totalExpenses: number;
    totalMaintenance: number;
    netAmount: number;
    status: string;
    paidAt?: string | null;
    notes?: string | null;
    owner: {
      id: string;
      firstName: string;
      lastName: string;
      email?: string;
      phone?: string;
      cin?: string;
      address?: string;
      bankAccount?: string;
      bankName?: string;
    };
  };
  payments: SettlementLineItem[];
  expenses: SettlementExpense[];
  maintenance: SettlementMaintenance[];
  agency?: Agency;
}

export const SettlementPrint = React.forwardRef<HTMLDivElement, SettlementPrintProps>(
  ({ settlement, payments, expenses, maintenance, agency }, ref) => {
    const totalCosts = expenses.reduce((s, e) => s + e.amount, 0) + maintenance.reduce((s, m) => s + m.cost, 0);

    return (
      <div ref={ref} className="p-6 max-w-4xl mx-auto bg-white text-black text-sm" style={{ fontFamily: 'Arial, sans-serif' }}>
        <div className="flex justify-between items-end border-b-2 border-black pb-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold uppercase">Décompte Propriétaire</h1>
            <p className="text-gray-500 text-xs mt-1">Édité le {formatDate(new Date().toISOString())}</p>
          </div>
          <div className="text-right">
            <h2 className="font-bold">{agency?.name ?? 'AGENCE PLUS'}</h2>
            {agency?.email && <p className="text-xs text-gray-600">{agency.email}</p>}
            {agency?.phone && <p className="text-xs text-gray-600">{agency.phone}</p>}
          </div>
        </div>

        <section className="mb-6">
          <h2 className="text-base font-bold border-b border-gray-300 mb-3 pb-1 uppercase">1. Propriétaire</h2>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1">
            <p><span className="text-gray-500">Nom :</span> <strong>{settlement.owner.firstName} {settlement.owner.lastName}</strong></p>
            <p><span className="text-gray-500">Téléphone :</span> {settlement.owner.phone || '—'}</p>
            <p><span className="text-gray-500">Email :</span> {settlement.owner.email || '—'}</p>
            <p><span className="text-gray-500">CIN :</span> {settlement.owner.cin || '—'}</p>
            {settlement.owner.bankName && <p><span className="text-gray-500">Banque :</span> {settlement.owner.bankName}</p>}
            {settlement.owner.bankAccount && <p><span className="text-gray-500">Compte :</span> {settlement.owner.bankAccount}</p>}
          </div>
        </section>

        <section className="mb-6">
          <h2 className="text-base font-bold border-b border-gray-300 mb-3 pb-1 uppercase">
            2. Période
          </h2>
          <p>
            Du <strong>{formatDate(settlement.periodStart)}</strong> au <strong>{formatDate(settlement.periodEnd)}</strong>
          </p>
          <p className="mt-1">
            Statut : <strong>{settlement.status === 'paid' ? 'Payé' : 'En attente'}</strong>
            {settlement.paidAt && <> · Payé le {formatDate(settlement.paidAt)}</>}
          </p>
        </section>

        {payments.length > 0 && (
          <section className="mb-6">
            <h2 className="text-base font-bold border-b border-gray-300 mb-3 pb-1 uppercase">3. Paiements de loyers</h2>
            <table className="w-full border-collapse border border-gray-300 text-xs">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border border-gray-300 px-2 py-1.5 text-left">Date</th>
                  <th className="border border-gray-300 px-2 py-1.5 text-left">Réf.</th>
                  <th className="border border-gray-300 px-2 py-1.5 text-left">Locataire</th>
                  <th className="border border-gray-300 px-2 py-1.5 text-right">Loyer</th>
                  <th className="border border-gray-300 px-2 py-1.5 text-right">Commission</th>
                  <th className="border border-gray-300 px-2 py-1.5 text-right">Net propriétaire</th>
                </tr>
              </thead>
              <tbody>
                {payments.map(p => (
                  <tr key={p.id}>
                    <td className="border border-gray-300 px-2 py-1.5">{formatDate(p.paymentDate)}</td>
                    <td className="border border-gray-300 px-2 py-1.5">{p.contract.reference}</td>
                    <td className="border border-gray-300 px-2 py-1.5">{p.tenant.firstName} {p.tenant.lastName}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right">{formatCurrency(p.amount)}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right">{formatCurrency(p.commissionAmount)}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right font-medium">{formatCurrency(p.ownerAmount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50 font-bold">
                  <td colSpan={3} className="border border-gray-300 px-2 py-1.5 text-right">Totaux</td>
                  <td className="border border-gray-300 px-2 py-1.5 text-right">{formatCurrency(settlement.totalRents)}</td>
                  <td className="border border-gray-300 px-2 py-1.5 text-right">{formatCurrency(settlement.totalCommissions)}</td>
                  <td className="border border-gray-300 px-2 py-1.5 text-right">{formatCurrency(payments.reduce((s, p) => s + p.ownerAmount, 0))}</td>
                </tr>
              </tfoot>
            </table>
          </section>
        )}

        {(expenses.length + maintenance.length) > 0 && (
          <section className="mb-6">
            <h2 className="text-base font-bold border-b border-gray-300 mb-3 pb-1 uppercase">4. Charges et dépenses</h2>
            <table className="w-full border-collapse border border-gray-300 text-xs">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border border-gray-300 px-2 py-1.5 text-left">Date</th>
                  <th className="border border-gray-300 px-2 py-1.5 text-left">Libellé</th>
                  <th className="border border-gray-300 px-2 py-1.5 text-left">Catégorie</th>
                  <th className="border border-gray-300 px-2 py-1.5 text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map(e => (
                  <tr key={e.id}>
                    <td className="border border-gray-300 px-2 py-1.5">{formatDate(e.date)}</td>
                    <td className="border border-gray-300 px-2 py-1.5">{e.description || e.category}</td>
                    <td className="border border-gray-300 px-2 py-1.5">{e.category}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right">{formatCurrency(e.amount)}</td>
                  </tr>
                ))}
                {maintenance.map(m => (
                  <tr key={m.id}>
                    <td className="border border-gray-300 px-2 py-1.5">{formatDate(m.createdAt)}</td>
                    <td className="border border-gray-300 px-2 py-1.5">{m.title}</td>
                    <td className="border border-gray-300 px-2 py-1.5">Maintenance</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right">{formatCurrency(m.cost)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50 font-bold">
                  <td colSpan={3} className="border border-gray-300 px-2 py-1.5 text-right">Total charges</td>
                  <td className="border border-gray-300 px-2 py-1.5 text-right">{formatCurrency(totalCosts)}</td>
                </tr>
              </tfoot>
            </table>
          </section>
        )}

        <section className="border-t-2 border-black pt-4 mt-8">
          <div className="flex justify-end">
            <div className="w-72 space-y-2">
              <div className="flex justify-between">
                <span>Total loyers</span>
                <span>{formatCurrency(settlement.totalRents)}</span>
              </div>
              <div className="flex justify-between text-red-600">
                <span>Commission ({((settlement.totalCommissions / settlement.totalRents) * 100 || 0).toFixed(1)}%)</span>
                <span>- {formatCurrency(settlement.totalCommissions)}</span>
              </div>
              <div className="flex justify-between text-red-600">
                <span>Charges et dépenses</span>
                <span>- {formatCurrency(settlement.totalExpenses)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold border-t border-black pt-2">
                <span>Net à reverser</span>
                <span>{formatCurrency(settlement.netAmount)}</span>
              </div>
            </div>
          </div>
        </section>

        {settlement.notes && (
          <section className="mt-6">
            <h2 className="text-base font-bold border-b border-gray-300 mb-2 pb-1 uppercase">Notes</h2>
            <p className="text-sm">{settlement.notes}</p>
          </section>
        )}

        <div className="mt-10 text-center text-xs text-gray-400 border-t border-gray-200 pt-3">
          Document généré par {agency?.name ?? 'AGENCE PLUS'} — Ce document est confidentiel.
        </div>
      </div>
    );
  }
);

SettlementPrint.displayName = 'SettlementPrint';
