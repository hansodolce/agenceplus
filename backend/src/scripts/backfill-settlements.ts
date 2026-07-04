import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  console.log('Backfilling settlements for existing payments...');

  const payments = await prisma.payment.findMany({
    where: { deletedAt: null },
    include: { contract: { select: { ownerId: true, reference: true } } },
    orderBy: { paymentDate: 'asc' },
  });

  console.log(`Found ${payments.length} payments`);

  let created = 0;
  let updated = 0;
  const seen = new Set<string>();

  for (const payment of payments) {
    if (!payment.contract.ownerId) continue;

    const year = payment.paymentDate.getFullYear();
    const month = payment.paymentDate.getMonth();
    const periodStart = new Date(year, month, 1);
    const periodEnd = new Date(year, month + 1, 0);

    const key = `${payment.agencyId}:${payment.contract.ownerId}:${periodStart.toISOString()}`;
    if (seen.has(key)) {
      const existing = await prisma.ownerSettlement.findFirst({
        where: { agencyId: payment.agencyId, ownerId: payment.contract.ownerId, periodStart, periodEnd, status: 'pending' }
      });
      if (existing) {
        await prisma.ownerSettlement.update({
          where: { id: existing.id },
          data: {
            totalRents: existing.totalRents + payment.amount,
            totalCommissions: existing.totalCommissions + payment.commissionAmount,
            netAmount: existing.netAmount + (payment.amount - payment.commissionAmount),
          }
        });
        updated++;
      }
      continue;
    }
    seen.add(key);

    const ownerProperties = await prisma.property.findMany({
      where: { ownerId: payment.contract.ownerId, agencyId: payment.agencyId, deletedAt: null },
      select: { id: true }
    });
    const propertyIds = ownerProperties.map(p => p.id);

    const [allPayments, expensesAgg, maintenanceAgg] = await Promise.all([
      prisma.payment.findMany({
        where: { contract: { ownerId: payment.contract.ownerId }, paymentDate: { gte: periodStart, lte: periodEnd }, agencyId: payment.agencyId, deletedAt: null },
        select: { amount: true, commissionAmount: true }
      }),
      prisma.expense.aggregate({
        where: { propertyId: { in: propertyIds }, date: { gte: periodStart, lte: periodEnd }, agencyId: payment.agencyId, deletedAt: null },
        _sum: { amount: true }
      }),
      prisma.maintenanceRequest.aggregate({
        where: { propertyId: { in: propertyIds }, createdAt: { gte: periodStart, lte: periodEnd }, agencyId: payment.agencyId, status: 'RESOLVED' },
        _sum: { cost: true }
      })
    ]);

    const totalRents = allPayments.reduce((s, p) => s + p.amount, 0);
    const totalCommissions = allPayments.reduce((s, p) => s + p.commissionAmount, 0);
    const totalExpenses = (expensesAgg._sum.amount || 0) + (maintenanceAgg._sum.cost || 0);

    await prisma.ownerSettlement.create({
      data: {
        agencyId: payment.agencyId,
        ownerId: payment.contract.ownerId,
        periodStart,
        periodEnd,
        totalRents,
        totalCommissions,
        totalExpenses,
        totalMaintenance: maintenanceAgg._sum.cost || 0,
        netAmount: totalRents - totalCommissions - totalExpenses,
        status: 'pending',
      }
    });
    created++;
  }

  console.log(`Done: ${created} settlements created, ${updated} updated`);
  await prisma.$disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
