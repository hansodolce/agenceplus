import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const divineAgency = await prisma.agency.findFirst({
    where: { slug: 'divine-immobilier', deletedAt: null },
  });

  if (!divineAgency) {
    throw new Error('Agency "Divine Immobilier" not found.');
  }

  const divineOwner1 = await prisma.owner.upsert({
    where: { id: 'divine-owner-1-id' },
    update: {},
    create: {
      id: 'divine-owner-1-id',
      agencyId: divineAgency.id,
      firstName: 'Patrice',
      lastName: 'Noubissi',
      email: 'patrice.noubissi@divineimmo.cm',
      phone: '+237 691 001 001',
      address: 'Makepe, Douala',
      cin: 'DIV-OWN-001',
    },
  });

  const divineOwner2 = await prisma.owner.upsert({
    where: { id: 'divine-owner-2-id' },
    update: {},
    create: {
      id: 'divine-owner-2-id',
      agencyId: divineAgency.id,
      firstName: 'Mireille',
      lastName: 'Tchoumi',
      email: 'mireille.tchoumi@divineimmo.cm',
      phone: '+237 691 001 002',
      address: 'Akwa, Douala',
      cin: 'DIV-OWN-002',
    },
  });

  await prisma.tenant.upsert({
    where: { id: 'divine-tenant-1-id' },
    update: {},
    create: {
      id: 'divine-tenant-1-id',
      agencyId: divineAgency.id,
      firstName: 'Carine',
      lastName: 'Mouafo',
      email: 'carine.mouafo@email.com',
      phone: '+237 692 101 001',
      profession: 'Responsable RH',
      address: 'Bonamoussadi, Douala',
    },
  });

  await prisma.tenant.upsert({
    where: { id: 'divine-tenant-2-id' },
    update: {},
    create: {
      id: 'divine-tenant-2-id',
      agencyId: divineAgency.id,
      firstName: 'Ulrich',
      lastName: 'Fokou',
      email: 'ulrich.fokou@email.com',
      phone: '+237 692 101 002',
      profession: 'Comptable',
      address: 'Logpom, Douala',
    },
  });

  const divineBuilding = await prisma.building.upsert({
    where: { id: 'divine-building-1-id' },
    update: {},
    create: {
      id: 'divine-building-1-id',
      agencyId: divineAgency.id,
      ownerId: divineOwner1.id,
      name: 'Residence Divine Prestige',
      address: 'Rue des Palmiers, Bonapriso',
      city: 'Douala',
      district: 'Bonapriso',
      totalFloors: 4,
      totalUnits: 12,
      yearBuilt: 2020,
      status: 'active',
    },
  });

  await prisma.floor.upsert({
    where: { id: 'divine-floor-0-id' },
    update: {},
    create: {
      id: 'divine-floor-0-id',
      agencyId: divineAgency.id,
      buildingId: divineBuilding.id,
      name: 'Rez-de-chaussee',
      number: 0,
      totalUnits: 3,
    },
  });

  await prisma.floor.upsert({
    where: { id: 'divine-floor-1-id' },
    update: {},
    create: {
      id: 'divine-floor-1-id',
      agencyId: divineAgency.id,
      buildingId: divineBuilding.id,
      name: '1er Etage',
      number: 1,
      totalUnits: 3,
    },
  });

  await prisma.floor.upsert({
    where: { id: 'divine-floor-2-id' },
    update: {},
    create: {
      id: 'divine-floor-2-id',
      agencyId: divineAgency.id,
      buildingId: divineBuilding.id,
      name: '2e Etage',
      number: 2,
      totalUnits: 3,
    },
  });

  await prisma.floor.upsert({
    where: { id: 'divine-floor-3-id' },
    update: {},
    create: {
      id: 'divine-floor-3-id',
      agencyId: divineAgency.id,
      buildingId: divineBuilding.id,
      name: '3e Etage',
      number: 3,
      totalUnits: 3,
    },
  });

  await prisma.unit.upsert({
    where: { id: 'divine-unit-001-id' },
    update: {},
    create: {
      id: 'divine-unit-001-id',
      agencyId: divineAgency.id,
      buildingId: divineBuilding.id,
      floorId: 'divine-floor-0-id',
      name: 'Appartement A01',
      type: 'APARTMENT',
      size: 82,
      rentAmount: 180000,
      chargesAmount: 20000,
      totalRent: 200000,
      bedrooms: 2,
      livingRooms: 1,
      bathrooms: 2,
      hasBalcony: true,
      hasParking: true,
      status: 'available',
    },
  });

  await prisma.unit.upsert({
    where: { id: 'divine-unit-002-id' },
    update: {},
    create: {
      id: 'divine-unit-002-id',
      agencyId: divineAgency.id,
      buildingId: divineBuilding.id,
      floorId: 'divine-floor-1-id',
      name: 'Appartement B11',
      type: 'APARTMENT',
      size: 95,
      rentAmount: 220000,
      chargesAmount: 25000,
      totalRent: 245000,
      bedrooms: 3,
      livingRooms: 1,
      bathrooms: 2,
      hasBalcony: true,
      hasParking: true,
      status: 'available',
    },
  });

  await prisma.unit.upsert({
    where: { id: 'divine-unit-003-id' },
    update: {},
    create: {
      id: 'divine-unit-003-id',
      agencyId: divineAgency.id,
      buildingId: divineBuilding.id,
      floorId: 'divine-floor-2-id',
      name: 'Studio C21',
      type: 'STUDIO',
      size: 42,
      rentAmount: 95000,
      chargesAmount: 10000,
      totalRent: 105000,
      bedrooms: 1,
      livingRooms: 1,
      bathrooms: 1,
      hasBalcony: false,
      hasParking: false,
      status: 'available',
    },
  });

  await prisma.unit.upsert({
    where: { id: 'divine-unit-004-id' },
    update: {},
    create: {
      id: 'divine-unit-004-id',
      agencyId: divineAgency.id,
      buildingId: divineBuilding.id,
      floorId: 'divine-floor-3-id',
      name: 'Appartement D31',
      type: 'APARTMENT',
      size: 120,
      rentAmount: 280000,
      chargesAmount: 30000,
      totalRent: 310000,
      bedrooms: 3,
      livingRooms: 2,
      bathrooms: 3,
      hasBalcony: true,
      hasParking: true,
      status: 'available',
    },
  });

  await prisma.property.upsert({
    where: { id: 'divine-property-1-id' },
    update: {},
    create: {
      id: 'divine-property-1-id',
      agencyId: divineAgency.id,
      ownerId: divineOwner2.id,
      name: 'Villa Divine Garden',
      type: 'VILLA',
      address: 'Cite Sic, Bonamoussadi',
      city: 'Douala',
      district: 'Bonamoussadi',
      size: 220,
      rentAmount: 450000,
      chargesAmount: 50000,
      totalRent: 500000,
      bedrooms: 4,
      livingRooms: 2,
      bathrooms: 3,
      hasGarage: true,
      hasGarden: true,
      status: 'available',
    },
  });

  await prisma.property.upsert({
    where: { id: 'divine-property-2-id' },
    update: {},
    create: {
      id: 'divine-property-2-id',
      agencyId: divineAgency.id,
      ownerId: divineOwner1.id,
      name: 'Studio City Zen',
      type: 'STUDIO',
      address: 'Ancienne Route, Makepe',
      city: 'Douala',
      district: 'Makepe',
      size: 38,
      rentAmount: 90000,
      chargesAmount: 10000,
      totalRent: 100000,
      bedrooms: 1,
      livingRooms: 1,
      bathrooms: 1,
      status: 'available',
    },
  });

  console.log('Divine Immobilier seed completed successfully.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
