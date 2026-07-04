import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const agency = await prisma.agency.findFirst({ where: { slug: 'divine-immobilier' } });
  if (!agency) throw new Error('Divine Immobilier agency not found');

  const tenant1 = await prisma.tenant.findUnique({ where: { id: 'divine-tenant-1-id' } });
  const tenant2 = await prisma.tenant.findUnique({ where: { id: 'divine-tenant-2-id' } });
  const owner1 = await prisma.owner.findUnique({ where: { id: 'divine-owner-1-id' } });
  const owner2 = await prisma.owner.findUnique({ where: { id: 'divine-owner-2-id' } });
  const unit1 = await prisma.unit.findUnique({ where: { id: 'divine-unit-001-id' } });
  const property1 = await prisma.property.findUnique({ where: { id: 'divine-property-1-id' } });
  const property2 = await prisma.property.findUnique({ where: { id: 'divine-property-2-id' } });

  if (!tenant1 || !tenant2 || !owner1 || !owner2 || !unit1 || !property1 || !property2) {
    throw new Error('Prerequisite seed entities not found');
  }

  // --- Contract 1: unit Appartement A01 / tenant1 / owner1 ---
  const contract1 = await prisma.contract.upsert({
    where: { id: 'divine-ctr-001' },
    update: {},
    create: {
      id: 'divine-ctr-001',
      agencyId: agency.id,
      unitId: unit1.id,
      tenantId: tenant1.id,
      ownerId: owner1.id,
      reference: 'CTR-DIVINE-2026-00001',
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
      rentAmount: 200000,
      chargesAmount: 20000,
      totalAmount: 220000,
      depositAmount: 400000,
      commissionPercent: 8,
      commissionMonths: 1,
      status: 'ACTIVE',
    },
  });

  // --- Contract 2: property Villa Divine Garden / tenant2 / owner2 ---
  const contract2 = await prisma.contract.upsert({
    where: { id: 'divine-ctr-002' },
    update: {},
    create: {
      id: 'divine-ctr-002',
      agencyId: agency.id,
      propertyId: property1.id,
      tenantId: tenant2.id,
      ownerId: owner2.id,
      reference: 'CTR-DIVINE-2026-00002',
      startDate: new Date('2026-02-01'),
      endDate: new Date('2027-01-31'),
      rentAmount: 500000,
      chargesAmount: 50000,
      totalAmount: 550000,
      depositAmount: 1000000,
      commissionPercent: 10,
      commissionMonths: 1,
      status: 'ACTIVE',
    },
  });

  const contracts = [
    { contract: contract1, tenant: tenant1, monthsPaid: 3 },
    { contract: contract2, tenant: tenant2, monthsPaid: 4 },
  ];

  let receiptSeq = 1;

  for (const { contract, tenant, monthsPaid } of contracts) {
    const start = new Date(contract.startDate);
    const end = new Date(contract.endDate);
    const current = new Date(start.getFullYear(), start.getMonth(), 1);
    let monthCount = 1;

    while (current <= end && monthCount <= monthsPaid) {
      const dueDate = new Date(current.getFullYear(), current.getMonth(), 5);
      const rentId = `divine-rent-${contract.id}-${monthCount}`;

      await prisma.rent.upsert({
        where: { id: rentId },
        update: {},
        create: {
          id: rentId,
          agencyId: agency.id,
          contractId: contract.id,
          dueDate,
          amountDue: contract.totalAmount,
          amountPaid: contract.totalAmount,
          status: 'PAID',
          paidAt: dueDate,
        },
      });

      const commissionAmount = Math.round(contract.totalAmount * (contract.commissionPercent / 100));
      const ownerAmount = contract.totalAmount - commissionAmount;

      const payment = await prisma.payment.upsert({
        where: { id: `divine-pmt-${contract.id}-${monthCount}` },
        update: {},
        create: {
          id: `divine-pmt-${contract.id}-${monthCount}`,
          agencyId: agency.id,
          contractId: contract.id,
          tenantId: tenant.id,
          rentId,
          amount: contract.totalAmount,
          method: 'MOBILE_MONEY',
          paymentDate: dueDate,
          fees: 0,
          commissionAmount,
          ownerAmount,
          receiptNumber: `RCP-DIVINE-${dueDate.getFullYear()}-${String(receiptSeq++).padStart(5, '0')}`,
        },
      });

      await prisma.commission.upsert({
        where: { id: `divine-comm-${contract.id}-${monthCount}` },
        update: {},
        create: {
          id: `divine-comm-${contract.id}-${monthCount}`,
          agencyId: agency.id,
          contractId: contract.id,
          paymentId: payment.id,
          type: 'management',
          amount: commissionAmount,
          rate: contract.commissionPercent,
          description: `Commission ${dueDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`,
        },
      });

      current.setMonth(current.getMonth() + 1);
      monthCount++;
    }
  }

  // --- Also create a pending rent for contract1 to show unpaid ---
  const pendingDate = new Date(2026, 4, 5);
  await prisma.rent.upsert({
    where: { id: 'divine-rent-ctr001-4' },
    update: {},
    create: {
      id: 'divine-rent-ctr001-4',
      agencyId: agency.id,
      contractId: contract1.id,
      dueDate: pendingDate,
      amountDue: contract1.totalAmount,
      amountPaid: 0,
      status: 'PENDING',
    },
  });

  console.log('Test data seeded: contracts, rents, payments, commissions');
  console.log(`  Contract 1 (${contract1.reference}): ${3} months paid`);
  console.log(`  Contract 2 (${contract2.reference}): ${4} months paid`);
  console.log('Go to Settlements > Nouveau décompte to verify.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
