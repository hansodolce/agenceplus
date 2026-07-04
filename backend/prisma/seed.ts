import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  const passwordHash = await bcrypt.hash('admin123', 12);

  const superAdminAgency = await prisma.agency.upsert({
    where: { slug: 'agenceplus' },
    update: {},
    create: {
      name: 'AgencePlus',
      slug: 'agenceplus',
      email: 'admin@agenceplus.com',
    },
  });

  await prisma.user.upsert({
    where: { id: 'super-admin-id' },
    update: {},
    create: {
      id: 'super-admin-id',
      agencyId: superAdminAgency.id,
      email: 'superadmin@agenceplus.com',
      passwordHash,
      firstName: 'Super',
      lastName: 'Admin',
      role: Role.SUPER_ADMIN,
      isActive: true,
    },
  });

  console.log('Seed completed successfully!');
  console.log('Super Admin: superadmin@agenceplus.com / admin123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
