import { PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const superAdmins = await prisma.user.findMany({
    where: {
      role: Role.SUPER_ADMIN,
      deletedAt: null,
    },
    select: {
      id: true,
      agencyId: true,
      email: true,
    },
  });

  if (superAdmins.length === 0) {
    throw new Error('No SUPER_ADMIN account found. Aborting purge.');
  }

  const preservedAgencyIds = Array.from(new Set(superAdmins.map((user) => user.agencyId)));
  const preservedUserIds = superAdmins.map((user) => user.id);

  console.log(`Keeping ${superAdmins.length} SUPER_ADMIN account(s): ${superAdmins.map((u) => u.email).join(', ')}`);
  console.log(`Keeping ${preservedAgencyIds.length} linked agency record(s).`);

  const results = await prisma.$transaction([
    prisma.notification.deleteMany({}),
    prisma.auditLog.deleteMany({}),
    prisma.document.deleteMany({}),
    prisma.inspection.deleteMany({}),
    prisma.maintenanceRequest.deleteMany({}),
    prisma.maintenanceProvider.deleteMany({}),
    prisma.ownerSettlement.deleteMany({}),
    prisma.commission.deleteMany({}),
    prisma.payment.deleteMany({}),
    prisma.rent.deleteMany({}),
    prisma.contract.deleteMany({}),
    prisma.expense.deleteMany({}),
    prisma.unit.deleteMany({}),
    prisma.floor.deleteMany({}),
    prisma.property.deleteMany({}),
    prisma.building.deleteMany({}),
    prisma.tenant.deleteMany({}),
    prisma.owner.deleteMany({}),
    prisma.user.deleteMany({
      where: {
        id: { notIn: preservedUserIds },
      },
    }),
    prisma.agency.deleteMany({
      where: {
        id: { notIn: preservedAgencyIds },
      },
    }),
  ]);

  const labels = [
    'notifications',
    'auditLogs',
    'documents',
    'inspections',
    'maintenanceRequests',
    'maintenanceProviders',
    'ownerSettlements',
    'commissions',
    'payments',
    'rents',
    'contracts',
    'expenses',
    'units',
    'floors',
    'properties',
    'buildings',
    'tenants',
    'owners',
    'users',
    'agencies',
  ];

  labels.forEach((label, index) => {
    console.log(`${label}: ${results[index].count}`);
  });

  console.log('Purge completed successfully.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
