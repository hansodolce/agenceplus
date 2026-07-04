import PDFDocument from 'pdfkit';
import { Response } from 'express';

function formatFrenchNumber(num: number): string {
  return num.toLocaleString('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function writeCenteredText(
  doc: PDFKit.PDFDocument,
  text: string,
  y: number,
  fontSize?: number
): void {
  const size = fontSize ?? 12;
  doc.fontSize(size);
  const width = doc.widthOfString(text);
  doc.text(text, (doc.page.width - doc.page.margins.left - doc.page.margins.right - width) / 2 + doc.page.margins.left, y);
}

function drawTable(
  doc: PDFKit.PDFDocument,
  headers: string[],
  rows: string[][],
  startY: number
): number {
  const marginLeft = doc.page.margins.left;
  const marginRight = doc.page.margins.right;
  const availableWidth = doc.page.width - marginLeft - marginRight;
  const colWidth = availableWidth / headers.length;
  const rowHeight = 20;
  let currentY = startY;

  const drawRow = (cells: string[], isHeader: boolean) => {
    const xStart = marginLeft;
    if (isHeader) {
      doc.rect(xStart, currentY, availableWidth, rowHeight).fill('#2c3e50');
    }
    doc.rect(xStart, currentY, availableWidth, rowHeight).stroke('#cccccc');

    for (let i = 0; i < cells.length; i++) {
      const cellX = xStart + i * colWidth;
      doc.rect(cellX, currentY, colWidth, rowHeight).stroke('#e0e0e0');
      doc.fontSize(9);
      if (isHeader) {
        doc.fillColor('#ffffff');
      } else {
        doc.fillColor('#333333');
      }
      doc.text(cells[i], cellX + 4, currentY + 5, {
        width: colWidth - 8,
        align: i === 0 ? 'left' : 'right',
        lineBreak: false,
      });
    }
    doc.fillColor('#000000');
    currentY += rowHeight;
  };

  drawRow(headers, true);
  for (const row of rows) {
    drawRow(row, false);
  }
  return currentY;
}

function addFooter(doc: PDFKit.PDFDocument): void {
  const bottomY = doc.page.height - 40;
  doc.fontSize(8).fillColor('#999999');
  doc.text(
    'AgencePlus - Gestion Locative',
    doc.page.margins.left,
    bottomY,
    { align: 'center', width: doc.page.width - doc.page.margins.left - doc.page.margins.right }
  );
  doc.text(
    `Page ${doc.bufferedPageRange().count}`,
    doc.page.margins.left,
    bottomY - 12,
    { align: 'right', width: doc.page.width - doc.page.margins.left - doc.page.margins.right }
  );
  doc.fillColor('#000000');
}

function addSectionTitle(doc: PDFKit.PDFDocument, title: string, y: number): number {
  doc.fontSize(13).font('Helvetica-Bold').fillColor('#2c3e50');
  doc.text(title, doc.page.margins.left, y);
  doc.moveTo(doc.page.margins.left, y + 18);
  doc.lineTo(doc.page.width - doc.page.margins.right, y + 18);
  doc.strokeColor('#2c3e50').lineWidth(1.5).stroke();
  doc.fillColor('#000000');
  return y + 26;
}

function addInfoLine(doc: PDFKit.PDFDocument, label: string, value: string, y: number): number {
  doc.font('Helvetica-Bold').fontSize(10).fillColor('#555555');
  doc.text(label, doc.page.margins.left, y);
  const labelWidth = doc.widthOfString(label) + 6;
  doc.font('Helvetica').fontSize(10).fillColor('#000000');
  doc.text(value, doc.page.margins.left + labelWidth, y);
  return y + 16;
}

function checkPageSpace(doc: PDFKit.PDFDocument, needed: number, y: number): number {
  if (y + needed > doc.page.height - 80) {
    addFooter(doc);
    doc.addPage();
    return doc.page.margins.top;
  }
  return y;
}

// ─── PUBLIC FUNCTIONS ────────────────────────────────────────────────────────

export function generateContract(contract: any, res: Response): void {
  const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="contrat-${contract.reference ?? '0000'}.pdf"`);
  doc.pipe(res);

  // Header
  doc.fontSize(22).font('Helvetica-Bold').fillColor('#1a237e');
  writeCenteredText(doc, 'AGENCE+', 50, 22);
  doc.fontSize(10).font('Helvetica').fillColor('#666666');
  writeCenteredText(doc, 'Agence Immobilière · Gestion Locative · Syndic', 76, 10);
  writeCenteredText(doc, '01 23 45 67 89 · contact@agenceplus.fr', 90, 10);
  doc.fillColor('#000000');

  // Separator
  doc.moveTo(50, 110).lineTo(545, 110).strokeColor('#1a237e').lineWidth(2).stroke();

  // Title
  doc.fontSize(26).font('Helvetica-Bold').fillColor('#1a237e');
  writeCenteredText(doc, 'CONTRAT DE LOCATION', 120, 26);
  doc.fillColor('#000000');

  // Reference + Date line
  let y = 155;
  doc.fontSize(10).font('Helvetica');
  doc.text(`Réf : ${contract.reference ?? '_______________'}`, 50, y);
  const today = new Date().toLocaleDateString('fr-FR');
  doc.text(`Date : ${contract.date ? new Date(contract.date).toLocaleDateString('fr-FR') : today}`, 400, y);
  y += 30;

  // ── 1. PARTIES ──
  y = checkPageSpace(doc, 90, y);
  y = addSectionTitle(doc, '1. PARTIES', y);

  doc.fontSize(10).font('Helvetica-Bold').fillColor('#2c3e50');
  doc.text('Le Bailleur (Propriétaire)', 50, y);
  y += 18;
  doc.font('Helvetica').fillColor('#000000');
  const owner = contract.owner ?? {};
  const ownerLines = [
    `Nom : ${owner.firstName ?? ''} ${owner.lastName ?? ''}`,
    `Adresse : ${owner.address ?? ''}`,
    `Tél : ${owner.phone ?? ''} · Email : ${owner.email ?? ''}`,
  ];
  for (const line of ownerLines) {
    doc.text(line, 50, y);
    y += 14;
  }

  y = checkPageSpace(doc, 60, y);
  doc.font('Helvetica-Bold').fillColor('#2c3e50');
  doc.text('Le Locataire', 50, y);
  y += 18;
  doc.font('Helvetica').fillColor('#000000');
  const tenant = contract.tenant ?? {};
  const tenantLines = [
    `Nom : ${tenant.firstName ?? ''} ${tenant.lastName ?? ''}`,
    `Adresse : ${tenant.address ?? ''}`,
    `Tél : ${tenant.phone ?? ''} · Email : ${tenant.email ?? ''}`,
  ];
  for (const line of tenantLines) {
    doc.text(line, 50, y);
    y += 14;
  }
  y += 10;

  // ── 2. DESCRIPTION DU BIEN ──
  y = checkPageSpace(doc, 100, y);
  y = addSectionTitle(doc, '2. DESCRIPTION DU BIEN', y);

  const unit = contract.unit ?? contract.property ?? {};
  const descLines = [
    ['Adresse', unit.address ?? ''],
    ['Type', unit.type ?? 'Appartement'],
    ['Surface', unit.surface ?? unit.area ? `${unit.surface ?? unit.area} m²` : ''],
    ['Pièces', `${unit.rooms ?? ''}`],
    ['Étage', unit.floor != null ? `${unit.floor}` : ''],
  ];
  for (const [label, value] of descLines) {
    if (value) {
      y = addInfoLine(doc, `${label} : `, value, y);
    }
  }
  y += 6;

  // ── 3. DURÉE DU BAIL ──
  y = checkPageSpace(doc, 80, y);
  y = addSectionTitle(doc, '3. DURÉE DU BAIL', y);

  const startDate = contract.startDate ? new Date(contract.startDate).toLocaleDateString('fr-FR') : '_______________';
  const endDate = contract.endDate ? new Date(contract.endDate).toLocaleDateString('fr-FR') : '_______________';
  y = addInfoLine(doc, 'Date de début : ', startDate, y);
  y = addInfoLine(doc, 'Date de fin : ', endDate, y);
  y = addInfoLine(doc, 'Durée : ', contract.duration ?? `${contract.durationMonths ?? 12} mois`, y);
  y += 6;

  // ── 4. LOYER ET CHARGES ──
  y = checkPageSpace(doc, 100, y);
  y = addSectionTitle(doc, '4. LOYER ET CHARGES', y);

  const rent = contract.rent ?? 0;
  const charges = contract.charges ?? 0;
  const total = rent + charges;
  const deposit = contract.deposit ?? rent;

  const financeHeaders = ['Libellé', 'Montant (€)'];
  const financeRows = [
    ['Loyer mensuel', formatFrenchNumber(rent)],
    ['Provision pour charges', formatFrenchNumber(charges)],
    ['Total mensuel', formatFrenchNumber(total)],
  ];
  y = drawTable(doc, financeHeaders, financeRows, y) + 6;
  y = addInfoLine(doc, 'Dépôt de garantie : ', `${formatFrenchNumber(deposit)} €`, y);
  y += 6;

  // ── 5. CONDITIONS PARTICULIÈRES ──
  y = checkPageSpace(doc, 120, y);
  y = addSectionTitle(doc, '5. CONDITIONS PARTICULIÈRES', y);

  doc.fontSize(10).font('Helvetica').fillColor('#000000');
  const terms = contract.terms ?? contract.conditionsParticulieres ?? 'Néant';
  doc.text(terms, 50, y, { width: 495, align: 'justify' });
  y += doc.heightOfString(terms, { width: 495 }) + 20;

  // Signatures
  y = checkPageSpace(doc, 80, y);
  if (y + 80 > doc.page.height - 60) {
    addFooter(doc);
    doc.addPage();
    y = doc.page.margins.top;
  }
  doc.fontSize(11).font('Helvetica-Bold');
  writeCenteredText(doc, 'SIGNATURES', y, 11);
  y += 20;

  doc.fontSize(10).font('Helvetica');
  doc.text('Fait à _______________, le _______________', 50, y, { align: 'center', width: 495 });
  y += 30;

  doc.rect(80, y, 180, 40).stroke('#cccccc');
  doc.text('Signature du Bailleur', 80, y + 14, { align: 'center', width: 180 });

  doc.rect(335, y, 180, 40).stroke('#cccccc');
  doc.text('Signature du Locataire', 335, y + 14, { align: 'center', width: 180 });

  // Footer
  addFooter(doc);
  doc.end();
}

export function generateReceipt(payment: any, res: Response): void {
  const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="quittance-${payment.reference ?? '0000'}.pdf"`);
  doc.pipe(res);

  // Header
  doc.fontSize(22).font('Helvetica-Bold').fillColor('#1a237e');
  writeCenteredText(doc, 'AGENCE+', 50, 22);
  doc.fillColor('#000000');

  doc.moveTo(50, 78).lineTo(545, 78).strokeColor('#1a237e').lineWidth(2).stroke();

  // Title
  doc.fontSize(26).font('Helvetica-Bold').fillColor('#1a237e');
  writeCenteredText(doc, 'QUITTANCE DE LOYER', 90, 26);
  doc.fillColor('#000000');

  let y = 125;
  doc.fontSize(10).font('Helvetica');
  doc.text(`N° ${payment.reference ?? '_______________'}`, 50, y);
  const dateStr = payment.date ? new Date(payment.date).toLocaleDateString('fr-FR') : new Date().toLocaleDateString('fr-FR');
  doc.text(`Date : ${dateStr}`, 400, y);
  y += 30;

  // Frame
  doc.rect(50, y, 495, 160).stroke('#e0e0e0').fillColor('#f9f9f9');
  doc.rect(50, y, 495, 160).fill('#f9f9f9');
  doc.rect(50, y, 495, 160).stroke('#e0e0e0');
  y += 16;

  const tenantName = payment.tenant ? `${payment.tenant.firstName ?? ''} ${payment.tenant.lastName ?? ''}` : '';
  const address = payment.property?.address ?? payment.unit?.address ?? '';
  const period = payment.period ?? payment.month ?? '';

  doc.fontSize(10).fillColor('#000000');
  doc.font('Helvetica-Bold');
  y = addInfoLine(doc, 'Locataire : ', tenantName, y);
  y = addInfoLine(doc, 'Adresse : ', address, y);
  y = addInfoLine(doc, 'Période : ', period, y);

  y += 10;

  const rent = payment.rent ?? 0;
  const charges = payment.charges ?? 0;
  const total = rent + charges;

  const payHeaders = ['Libellé', 'Montant (€)'];
  const payRows = [
    ['Loyer', formatFrenchNumber(rent)],
    ['Charges', formatFrenchNumber(charges)],
    ['Total', formatFrenchNumber(total)],
  ];
  y = drawTable(doc, payHeaders, payRows, y + 6);

  y += 10;
  y = addInfoLine(doc, 'Mode de paiement : ', payment.paymentMethod ?? '_______________', y);
  y += 16;

  // Amount in words
  doc.fontSize(10).font('Helvetica-Bold');
  doc.text(`Reçu de la somme de : ${formatFrenchNumber(total)} €`, 50, y);
  y += 16;
  doc.font('Helvetica').fontSize(10);
  const totalInt = Math.floor(total);
  const cents = Math.round((total - totalInt) * 100);
  let inWords = `${totalInt} euros`;
  if (cents > 0) inWords += ` et ${cents} centimes`;
  doc.text(`(Soit ${inWords})`, 50, y);

  y += 30;
  doc.rect(80, y, 180, 40).stroke('#cccccc');
  doc.fontSize(10).font('Helvetica-Bold');
  writeCenteredText(doc, 'Cachet et signature', y + 14);

  addFooter(doc);
  doc.end();
}

export function generateOwnerStatement(settlement: any, res: Response): void {
  const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="releve-${settlement.reference ?? '0000'}.pdf"`);
  doc.pipe(res);

  doc.fontSize(22).font('Helvetica-Bold').fillColor('#1a237e');
  writeCenteredText(doc, 'AGENCE+', 50, 22);
  doc.fillColor('#000000');

  doc.moveTo(50, 78).lineTo(545, 78).strokeColor('#1a237e').lineWidth(2).stroke();

  doc.fontSize(22).font('Helvetica-Bold').fillColor('#1a237e');
  writeCenteredText(doc, 'RELEVÉ DE COMPTE PROPRIÉTAIRE', 90, 22);
  doc.fillColor('#000000');

  let y = 125;
  doc.fontSize(10).font('Helvetica');
  const periodLabel = settlement.period ?? `${settlement.month ?? ''} ${settlement.year ?? ''}`;
  doc.text(`Période : ${periodLabel}`, 50, y);
  const dateStr = settlement.date ? new Date(settlement.date).toLocaleDateString('fr-FR') : new Date().toLocaleDateString('fr-FR');
  doc.text(`Édité le : ${dateStr}`, 400, y);
  y += 30;

  doc.font('Helvetica-Bold');
  const owner = settlement.owner ?? {};
  y = addInfoLine(doc, 'Propriétaire : ', `${owner.firstName ?? ''} ${owner.lastName ?? ''}`, y);
  y = addInfoLine(doc, 'Adresse : ', owner.address ?? '', y);
  y += 10;

  // Table
  const rentsCollected = settlement.rentsCollected ?? settlement.totalRent ?? 0;
  const commissions = settlement.commissions ?? settlement.agencyFees ?? 0;
  const expenses = settlement.expenses ?? 0;
  const maintenance = settlement.maintenance ?? 0;
  const netDue = rentsCollected - commissions - expenses - maintenance;

  const sHeaders = ['Libellé', 'Montant (€)'];
  const sRows = [
    ['Loyers encaissés', formatFrenchNumber(rentsCollected)],
    ['Commission agence', `-${formatFrenchNumber(commissions)}`],
    ['Frais de gestion', `-${formatFrenchNumber(expenses)}`],
    ['Entretien / Réparations', `-${formatFrenchNumber(maintenance)}`],
    ['Net dû', formatFrenchNumber(netDue)],
  ];
  y = drawTable(doc, sHeaders, sRows, y) + 10;

  y = addInfoLine(doc, 'Statut : ', settlement.status ?? 'En attente', y);

  addFooter(doc);
  doc.end();
}

export function generateInvoice(invoice: any, res: Response): void {
  const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="facture-${invoice.reference ?? '0000'}.pdf"`);
  doc.pipe(res);

  // Agency info (left)
  doc.fontSize(12).font('Helvetica-Bold').fillColor('#1a237e');
  doc.text('AGENCE+', 50, 50);
  doc.fontSize(9).font('Helvetica').fillColor('#333333');
  doc.text('12 Rue de la Paix, 75001 Paris', 50, 68);
  doc.text('01 23 45 67 89 · contact@agenceplus.fr', 50, 82);
  doc.text('SIRET : 123 456 789 00012 · APE : 6831A', 50, 96);

  // Invoice info (right)
  doc.font('Helvetica-Bold').fontSize(10).fillColor('#1a237e');
  doc.text('FACTURE DE COMMISSION', 350, 50, { align: 'right', width: 200 });
  doc.font('Helvetica').fontSize(9).fillColor('#333333');
  const invoiceRef = invoice.reference ?? 'FACT-0000';
  doc.text(`N° ${invoiceRef}`, 350, 66, { align: 'right', width: 200 });
  const invDate = invoice.date ? new Date(invoice.date).toLocaleDateString('fr-FR') : new Date().toLocaleDateString('fr-FR');
  doc.text(`Date : ${invDate}`, 350, 80, { align: 'right', width: 200 });

  // Separator
  doc.moveTo(50, 115).lineTo(545, 115).strokeColor('#1a237e').lineWidth(1.5).stroke();

  let y = 130;

  // Client info
  doc.font('Helvetica-Bold').fontSize(10).fillColor('#2c3e50');
  doc.text('Client :', 50, y);
  y += 16;
  doc.font('Helvetica').fontSize(9).fillColor('#000000');
  const client = invoice.client ?? invoice.owner ?? {};
  const clientLines = [
    `${client.firstName ?? ''} ${client.lastName ?? ''}`,
    client.address ?? '',
    `Tél : ${client.phone ?? ''}`,
    `Email : ${client.email ?? ''}`,
  ];
  for (const line of clientLines) {
    if (line.trim()) { doc.text(line, 50, y); y += 13; }
  }

  // Period
  const invPeriod = invoice.period ?? `${invoice.month ?? ''} ${invoice.year ?? ''}`.trim();
  if (invPeriod) {
    doc.text(`Période concernée : ${invPeriod}`, 50, y + 4);
    y += 20;
  }
  y += 6;

  // Services table
  const services = invoice.services ?? invoice.items ?? [
    { description: 'Commission de gestion locative', amount: invoice.commission ?? 0 },
  ];

  const iHeaders = ['Service', 'Montant HT (€)'];
  const iRows = services.map((s: any) => [
    s.description ?? s.service ?? '',
    formatFrenchNumber(s.amount ?? s.price ?? 0),
  ]);

  y = drawTable(doc, iHeaders, iRows, y) + 6;

  const total = invoice.total ?? (invoice.commission ?? 0);
  y = addInfoLine(doc, 'Total TTC : ', `${formatFrenchNumber(total)} €`, y);
  y += 10;

  doc.font('Helvetica-Bold').fontSize(9).fillColor('#666666');
  doc.text('Conditions de paiement : Paiement sous 30 jours', 50, y);

  addFooter(doc);
  doc.end();
}

export function generateInspectionReport(inspection: any, res: Response): void {
  const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="etat-des-lieux-${inspection.reference ?? '0000'}.pdf"`);
  doc.pipe(res);

  doc.fontSize(22).font('Helvetica-Bold').fillColor('#1a237e');
  writeCenteredText(doc, 'AGENCE+', 50, 22);
  doc.fillColor('#000000');

  doc.moveTo(50, 78).lineTo(545, 78).strokeColor('#1a237e').lineWidth(2).stroke();

  const isEntry = inspection.type === 'ENTRY' || inspection.type === 'ENTRÉE';
  const titleText = isEntry ? "ÉTAT DES LIEUX D'ENTRÉE" : 'ÉTAT DES LIEUX DE SORTIE';

  doc.fontSize(20).font('Helvetica-Bold').fillColor('#1a237e');
  writeCenteredText(doc, titleText, 90, 20);
  doc.fillColor('#000000');

  let y = 125;
  doc.fontSize(10).font('Helvetica');
  const inspDate = inspection.date ? new Date(inspection.date).toLocaleDateString('fr-FR') : new Date().toLocaleDateString('fr-FR');
  doc.text(`Date : ${inspDate}`, 50, y);
  doc.text(`Réf : ${inspection.reference ?? '_______________'}`, 400, y);
  y += 24;

  doc.font('Helvetica-Bold');
  y = addInfoLine(doc, 'Inspecteur : ', inspection.inspector ?? inspection.agent ?? '', y);
  y = addInfoLine(doc, 'Adresse du bien : ', inspection.property?.address ?? inspection.address ?? '', y);
  y += 6;

  // Observations
  y = addSectionTitle(doc, 'OBSERVATIONS', y);

  const observations = inspection.observations ?? inspection.items ?? [];
  if (observations.length === 0) {
    doc.font('Helvetica').fontSize(10).fillColor('#999999');
    doc.text('Aucune observation.', 50, y);
    y += 16;
  } else {
    doc.font('Helvetica').fontSize(10).fillColor('#000000');
    for (const obs of observations) {
      y = checkPageSpace(doc, 24, y);
      const roomLabel = obs.room ? `${obs.room} : ` : '';
      doc.font('Helvetica-Bold');
      doc.text(roomLabel, 50, y);
      doc.font('Helvetica');
      doc.text(obs.description ?? obs.comment ?? '', 50, y, { indent: doc.widthOfString(roomLabel) });
      y += doc.heightOfString(obs.description ?? obs.comment ?? '', { width: 495 - doc.widthOfString(roomLabel) }) + 14;
    }
  }

  // Photos placeholder
  y = checkPageSpace(doc, 60, y);
  y = addSectionTitle(doc, 'PHOTOS', y);
  doc.rect(50, y, 495, 60).stroke('#cccccc');
  doc.fontSize(10).font('Helvetica').fillColor('#aaaaaa');
  writeCenteredText(doc, '(Photos jointes au document original)', y + 24);
  y += 70;

  // Signature area
  y = checkPageSpace(doc, 70, y);
  doc.fontSize(11).font('Helvetica-Bold');
  writeCenteredText(doc, 'SIGNATURES', y, 11);
  y += 20;

  doc.rect(80, y, 180, 40).stroke('#cccccc');
  doc.fontSize(9).font('Helvetica');
  doc.text('Le Bailleur / Agent', 80, y + 14, { align: 'center', width: 180 });

  doc.rect(335, y, 180, 40).stroke('#cccccc');
  doc.text('Le Locataire', 335, y + 14, { align: 'center', width: 180 });

  addFooter(doc);
  doc.end();
}

export function generateReport(reportData: any, type: string, res: Response): void {
  const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
  const safeType = (type ?? 'report').replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="rapport-${safeType}-${reportData.reference ?? '0000'}.pdf"`);
  doc.pipe(res);

  // Title
  const titleMap: Record<string, string> = {
    'rent': 'Rapport des Loyers',
    'occupancy': "Rapport d'Occupation",
    'financial': 'Rapport Financier',
    'activity': "Rapport d'Activité",
    'owner': 'Relevé Propriétaire',
    'tenant': 'Rapport Locataires',
  };
  const title = titleMap[type] ?? 'Rapport';

  doc.fontSize(22).font('Helvetica-Bold').fillColor('#1a237e');
  writeCenteredText(doc, title, 50, 22);
  doc.fillColor('#000000');

  doc.moveTo(50, 78).lineTo(545, 78).strokeColor('#1a237e').lineWidth(2).stroke();

  let y = 95;
  doc.fontSize(10).font('Helvetica');
  const period = reportData.period ?? `${reportData.month ?? ''} ${reportData.year ?? ''}`.trim();
  if (period) {
    doc.text(`Période : ${period}`, 50, y);
    y += 20;
  }
  const rDate = reportData.date ? new Date(reportData.date).toLocaleDateString('fr-FR') : new Date().toLocaleDateString('fr-FR');
  doc.text(`Généré le : ${rDate}`, 50, y);
  y += 30;

  // Summary table
  if (reportData.summary) {
    const summaryHeaders = Object.keys(reportData.summary);
    const summaryRow = summaryHeaders.map((h) => {
      const v = reportData.summary[h];
      return typeof v === 'number' ? formatFrenchNumber(v) : String(v ?? '');
    });
    if (summaryHeaders.length > 0) {
      y = drawTable(doc, summaryHeaders, [summaryRow], y) + 10;
    }
  }

  // Generic data table
  if (reportData.data && reportData.data.length > 0 && reportData.columns) {
    y = checkPageSpace(doc, 40, y);
    doc.fontSize(12).font('Helvetica-Bold').fillColor('#2c3e50');
    doc.text('Détails', 50, y);
    y += 20;

    const rows = reportData.data.map((row: any) =>
      reportData.columns.map((col: string) => {
        const v = row[col];
        return typeof v === 'number' ? formatFrenchNumber(v) : String(v ?? '');
      })
    );
    y = drawTable(doc, reportData.columns, rows, y) + 10;
  }

  // Bar chart (simple rectangles)
  if (reportData.chart && reportData.chart.labels && reportData.chart.values) {
    y = checkPageSpace(doc, 150, y);
    y = addSectionTitle(doc, 'Graphique', y);

    const chartX = 70;
    const chartY = y + 10;
    const chartWidth = 455;
    const chartHeight = 120;
    const barCount = reportData.chart.labels.length;
    const barWidth = Math.min(40, (chartWidth - 20) / barCount);
    const maxVal = Math.max(...reportData.chart.values, 1);

    doc.rect(chartX, chartY, chartWidth, chartHeight).stroke('#cccccc');

    for (let i = 0; i < barCount; i++) {
      const barH = (reportData.chart.values[i] / maxVal) * (chartHeight - 20);
      const bx = chartX + 10 + i * (barWidth + 8);
      const by = chartY + chartHeight - 10 - barH;

      doc.rect(bx, by, barWidth, barH).fill('#3498db');
      doc.fillColor('#000000');

      doc.fontSize(7).font('Helvetica');
      const label = reportData.chart.labels[i];
      doc.text(String(label), bx, chartY + chartHeight - 6, { width: barWidth + 8, align: 'center' });

      doc.fontSize(7).font('Helvetica');
      doc.text(formatFrenchNumber(reportData.chart.values[i]), bx, by - 10, { width: barWidth + 8, align: 'center' });
    }
    y = chartY + chartHeight + 20;
  }

  addFooter(doc);
  doc.end();
}
