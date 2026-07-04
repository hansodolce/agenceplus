import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Looking for PAID rents without Payment records...');

  const paidRents = await prisma.rent.findMany({
    where: { status: 'PAID', amountPaid: { gt: 0 } },
    include: { contract: { select: { id: true, agencyId: true, tenantId: true, commissionPercent: true } } }
  });

  const paymentRentIds = await prisma.payment.findMany({
    where: { rentId: { not: null } },
    select: { rentId: true }
  });
  const existingIds = new Set(paymentRentIds.map(p => p.rentId));

  const missing = paidRents.filter(r => !existingIds.has(r.id));

  if (missing.length === 0) {
    console.log('All PAID rents already have Payment records.');
    return;
  }

  console.log(`Found ${missing.length} PAID rents without Payment records. Creating...`);

  let created = 0;
  for (const rent of missing) {
    const commissionRate = rent.contract.commissionPercent || 0;
    const commissionAmount = rent.amountDue * commissionRate / 100;
    const ownerAmount = rent.amountDue - commissionAmount;
    const year = rent.dueDate.getFullYear();

    const lastPayment = await prisma.payment.findFirst({
      where: { agencyId: rent.agencyId, receiptNumber: { startsWith: `RCP-MIG-${year}` } },
      orderBy: { createdAt: 'desc' }
    });
    let seq = 1;
    if (lastPayment?.receiptNumber) {
      const parts = lastPayment.receiptNumber.split('-');
      seq = parseInt(parts[parts.length - 1]) + 1;
    }

    const payment = await prisma.payment.create({
      data: {
        agencyId: rent.agencyId,
        contractId: rent.contractId,
        tenantId: rent.contract.tenantId,
        rentId: rent.id,
        amount: rent.amountDue,
        method: 'OTHER',
        reference: `Migration avance loyer ${rent.dueDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`,
        paymentDate: rent.dueDate,
        fees: 0,
        commissionAmount,
        ownerAmount,
        receiptNumber: `RCP-MIG-${year}-${String(seq).padStart(4, '0')}`
      }
    });

    if (commissionAmount > 0) {
      await prisma.commission.create({
        data: {
          agencyId: rent.agencyId,
          contractId: rent.contractId,
          paymentId: payment.id,
          type: 'management',
          amount: commissionAmount,
          rate: commissionRate,
          description: `Commission migration avance loyer ${rent.dueDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`
        }
      });
    }

    created++;
    if (created % 10 === 0) console.log(`  ${created}/${missing.length} created...`);
  }

  console.log(`Done! ${created} Payment records created.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
