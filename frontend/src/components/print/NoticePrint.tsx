import React from 'react';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Agency } from '@/types';

interface NoticePrintProps {
  noticeType: 'PAYMENT_REMINDER' | 'FORMAL_NOTICE' | 'TERMINATION' | 'EVICTION';
  recipientName: string;
  recipientAddress?: string;
  contractRef: string;
  propertyName: string;
  propertyAddress: string;
  amountDue?: number;
  dueDate?: string;
  lateDays?: number;
  agency?: Agency;
}

const noticeTitles: Record<string, string> = {
  PAYMENT_REMINDER: 'Lettre de Relance — Impayé de Loyer',
  FORMAL_NOTICE: 'Mise en Demeure de Payer',
  TERMINATION: 'Notification de Résiliation de Bail',
  EVICTION: 'Commandement de Quitter les Lieux',
};

const noticeLegalTexts: Record<string, string> = {
  PAYMENT_REMINDER: `Par la présente, nous avons l'honneur de vous rappeler que le loyer mentionné ci-dessous, échu et impayé à ce jour, doit nous parvenir dans les meilleurs délais.
Nous vous prions de bien vouloir régulariser votre situation sous huitaine, faute de quoi des pénalités de retard pourront vous être appliquées conformément aux dispositions contractuelles.`,
  FORMAL_NOTICE: `Par la présente, nous vous mettons en demeure de payer les sommes dues au titre du contrat de bail mentionné ci-dessus, dans un délai de quinze (15) jours à compter de la réception de la présente.
Passé ce délai, et conformément à la clause résolutoire insérée dans le contrat de bail, la résiliation de plein droit du bail pourra être constatée et poursuivie devant les juridictions compétentes.
Nous vous rappelons qu'à défaut de paiement, vous vous exposez à une procédure judiciaire d'expulsion.`,
  TERMINATION: `Par la présente, nous vous notifions la résiliation du contrat de bail susvisé, conformément aux dispositions contractuelles et légales en vigueur.
Le contrat prendra fin à la date prévue dans les clauses résolutoires ou à l'issue du délai légal de préavis.
Vous êtes invité à prendre contact avec notre agence afin d'organiser l'état des lieux de sortie et la remise des clés.`,
  EVICTION: `Par la présente, nous vous signifions l'ordre de quitter les lieux loués situés à l'adresse mentionnée ci-dessus.
Conformément à la décision de justice ou à la clause résolutoire acquise, vous devez libérer les lieux dans le délai imparti.
À défaut de libération volontaire, il sera procédé à votre expulsion par voie légale avec le concours de la force publique.`,
};

export const NoticePrint = React.forwardRef<HTMLDivElement, NoticePrintProps>(
  ({ noticeType, recipientName, recipientAddress, contractRef, propertyName, propertyAddress, amountDue, dueDate, lateDays, agency }, ref) => {
    return (
      <div ref={ref} className="p-8 max-w-3xl mx-auto bg-white text-black text-sm" style={{ fontFamily: 'Times New Roman, serif', lineHeight: '1.6' }}>
        <div className="flex justify-between items-end border-b-2 border-black pb-3 mb-6">
          <div>
            <h2 className="font-bold">{agency?.name ?? 'AGENCE PLUS'}</h2>
            {agency?.email && <p className="text-xs text-gray-600">{agency.email}</p>}
            {agency?.phone && <p className="text-xs text-gray-600">{agency.phone}</p>}
            {agency?.address && <p className="text-xs text-gray-600">{agency.address}</p>}
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-600">Fait le {formatDate(new Date().toISOString())}</p>
            <p className="text-xs text-gray-600">Réf. : {contractRef}</p>
          </div>
        </div>

        <div className="mb-6">
          <p className="font-bold">Lettre recommandée avec accusé de réception</p>
        </div>

        <div className="mb-6">
          <p className="font-bold">À l'attention de :</p>
          <p className="text-lg font-bold">{recipientName}</p>
          {recipientAddress && <p className="text-gray-600">{recipientAddress}</p>}
          <p className="text-gray-600">{propertyAddress}</p>
        </div>

        <h1 className="text-xl font-bold uppercase text-center mb-6">{noticeTitles[noticeType]}</h1>

        <p className="mb-4">Objet : <strong>{noticeTitles[noticeType]}</strong> — Contrat n° {contractRef}</p>
        <p className="mb-4">Bien concerné : <strong>{propertyName}</strong> — {propertyAddress}</p>

        {(amountDue != null || dueDate) && (
          <div className="bg-gray-50 border border-gray-200 p-4 rounded mb-6">
            <h3 className="font-bold mb-2">Détail de la somme due</h3>
            {amountDue != null && (
              <p>Montant total dû : <strong className="text-red-600">{formatCurrency(amountDue)}</strong></p>
            )}
            {dueDate && <p>Échéance : {formatDate(dueDate)}</p>}
            {lateDays != null && lateDays > 0 && (
              <p>Retard constaté : {lateDays} jour(s)</p>
            )}
          </div>
        )}

        <div className="mb-6 leading-relaxed text-justify">
          <p>{noticeLegalTexts[noticeType]}</p>
        </div>

        <div className="mt-12 pt-8 border-t border-black">
          <p className="mb-6">Veuillez agréer, Madame, Monsieur, l'expression de nos salutations distinguées.</p>
          <div className="flex justify-end">
            <div className="text-center">
              <p className="font-bold">{agency?.name ?? 'AGENCE PLUS'}</p>
              <p className="mt-10 text-sm text-gray-400">Signature et Cachet</p>
            </div>
          </div>
        </div>
        <div className="text-center text-xs text-gray-400 mt-8 pt-4 border-t border-gray-200">
          Document généré par {agency?.name ?? 'AGENCE PLUS'} — Ce document est confidentiel.
        </div>
      </div>
    );
  }
);

NoticePrint.displayName = 'NoticePrint';
