import { prisma } from '../index';

interface SearchResult {
  id: string;
  type: string;
  title: string;
  subtitle: string;
  url: string;
  matchField: string;
}

interface GroupedResults {
  buildings: SearchResult[];
  properties: SearchResult[];
  tenants: SearchResult[];
  owners: SearchResult[];
  contracts: SearchResult[];
  units: SearchResult[];
  counts: Record<string, number>;
}

export async function searchAll(
  agencyId: string,
  query: string,
  limit: number = 5
): Promise<GroupedResults> {
  const sanitized = query.trim();
  if (!sanitized) {
    return { buildings: [], properties: [], tenants: [], owners: [], contracts: [], units: [], counts: {} };
  }

  const [buildings, properties, tenants, owners, contracts, units] = await Promise.all([
    prisma.building.findMany({
      where: {
        agencyId,
        deletedAt: null,
        OR: [
          { name: { contains: sanitized, mode: 'insensitive' } },
          { address: { contains: sanitized, mode: 'insensitive' } },
          { city: { contains: sanitized, mode: 'insensitive' } },
        ],
      },
      take: limit,
      select: { id: true, name: true, address: true, city: true },
    }),
    prisma.property.findMany({
      where: {
        agencyId,
        deletedAt: null,
        OR: [
          { name: { contains: sanitized, mode: 'insensitive' } },
          { address: { contains: sanitized, mode: 'insensitive' } },
          { city: { contains: sanitized, mode: 'insensitive' } },
        ],
      },
      take: limit,
      select: { id: true, name: true, address: true, city: true },
    }),
    prisma.tenant.findMany({
      where: {
        agencyId,
        deletedAt: null,
        OR: [
          { firstName: { contains: sanitized, mode: 'insensitive' } },
          { lastName: { contains: sanitized, mode: 'insensitive' } },
          { email: { contains: sanitized, mode: 'insensitive' } },
          { phone: { contains: sanitized } },
          { cin: { contains: sanitized, mode: 'insensitive' } },
        ],
      },
      take: limit,
      select: { id: true, firstName: true, lastName: true, email: true, phone: true },
    }),
    prisma.owner.findMany({
      where: {
        agencyId,
        deletedAt: null,
        OR: [
          { firstName: { contains: sanitized, mode: 'insensitive' } },
          { lastName: { contains: sanitized, mode: 'insensitive' } },
          { email: { contains: sanitized, mode: 'insensitive' } },
          { phone: { contains: sanitized } },
          { cin: { contains: sanitized, mode: 'insensitive' } },
        ],
      },
      take: limit,
      select: { id: true, firstName: true, lastName: true, email: true, phone: true },
    }),
    prisma.contract.findMany({
      where: {
        agencyId,
        deletedAt: null,
        reference: { contains: sanitized, mode: 'insensitive' },
      },
      take: limit,
      select: { id: true, reference: true, tenant: { select: { firstName: true, lastName: true } } },
    }),
    prisma.unit.findMany({
      where: {
        agencyId,
        deletedAt: null,
        name: { contains: sanitized, mode: 'insensitive' },
      },
      take: limit,
      select: { id: true, name: true, building: { select: { name: true } } },
    }),
  ]);

  const mapBuilding = (b: typeof buildings[0]): SearchResult => ({
    id: b.id,
    type: 'Building',
    title: b.name,
    subtitle: [b.address, b.city].filter(Boolean).join(', '),
    url: `/buildings/${b.id}`,
    matchField: b.name.toLowerCase().includes(sanitized.toLowerCase()) ? 'name' : 'address',
  });

  const mapProperty = (p: typeof properties[0]): SearchResult => ({
    id: p.id,
    type: 'Property',
    title: p.name,
    subtitle: [p.address, p.city].filter(Boolean).join(', '),
    url: `/properties/${p.id}`,
    matchField: p.name.toLowerCase().includes(sanitized.toLowerCase()) ? 'name' : 'address',
  });

  const mapTenant = (t: typeof tenants[0]): SearchResult => ({
    id: t.id,
    type: 'Tenant',
    title: `${t.firstName} ${t.lastName}`,
    subtitle: [t.email, t.phone].filter(Boolean).join(' · '),
    url: `/tenants/${t.id}`,
    matchField: [t.firstName, t.lastName, t.email, t.phone].find(
      f => f?.toLowerCase().includes(sanitized.toLowerCase())
    ) ? 'name' : 'cin',
  });

  const mapOwner = (o: typeof owners[0]): SearchResult => ({
    id: o.id,
    type: 'Owner',
    title: `${o.firstName} ${o.lastName}`,
    subtitle: [o.email, o.phone].filter(Boolean).join(' · '),
    url: `/owners/${o.id}`,
    matchField: [o.firstName, o.lastName, o.email, o.phone].find(
      f => f?.toLowerCase().includes(sanitized.toLowerCase())
    ) ? 'name' : 'cin',
  });

  const mapContract = (c: typeof contracts[0]): SearchResult => ({
    id: c.id,
    type: 'Contract',
    title: c.reference,
    subtitle: c.tenant ? `${c.tenant.firstName} ${c.tenant.lastName}` : '',
    url: `/contracts/${c.id}`,
    matchField: 'reference',
  });

  const mapUnit = (u: typeof units[0]): SearchResult => ({
    id: u.id,
    type: 'Unit',
    title: u.name,
    subtitle: u.building?.name || '',
    url: `/buildings/units/${u.id}`,
    matchField: 'name',
  });

  const bResults = buildings.map(mapBuilding);
  const pResults = properties.map(mapProperty);
  const tResults = tenants.map(mapTenant);
  const oResults = owners.map(mapOwner);
  const cResults = contracts.map(mapContract);
  const uResults = units.map(mapUnit);

  const counts: Record<string, number> = {
    buildings: bResults.length,
    properties: pResults.length,
    tenants: tResults.length,
    owners: oResults.length,
    contracts: cResults.length,
    units: uResults.length,
  };

  return {
    buildings: bResults,
    properties: pResults,
    tenants: tResults,
    owners: oResults,
    contracts: cResults,
    units: uResults,
    counts,
  };
}

export async function searchTenants(agencyId: string, query: string) {
  if (!query.trim()) return [];
  return prisma.tenant.findMany({
    where: {
      agencyId,
      deletedAt: null,
      OR: [
        { firstName: { contains: query, mode: 'insensitive' } },
        { lastName: { contains: query, mode: 'insensitive' } },
        { email: { contains: query, mode: 'insensitive' } },
        { phone: { contains: query } },
        { cin: { contains: query, mode: 'insensitive' } },
      ],
    },
    take: 20,
    select: { id: true, firstName: true, lastName: true, email: true, phone: true, cin: true },
  });
}

export async function searchOwners(agencyId: string, query: string) {
  if (!query.trim()) return [];
  return prisma.owner.findMany({
    where: {
      agencyId,
      deletedAt: null,
      OR: [
        { firstName: { contains: query, mode: 'insensitive' } },
        { lastName: { contains: query, mode: 'insensitive' } },
        { email: { contains: query, mode: 'insensitive' } },
        { phone: { contains: query } },
        { cin: { contains: query, mode: 'insensitive' } },
      ],
    },
    take: 20,
    select: { id: true, firstName: true, lastName: true, email: true, phone: true, cin: true },
  });
}

export async function searchProperties(agencyId: string, query: string) {
  if (!query.trim()) return [];
  return prisma.property.findMany({
    where: {
      agencyId,
      deletedAt: null,
      OR: [
        { name: { contains: query, mode: 'insensitive' } },
        { address: { contains: query, mode: 'insensitive' } },
        { city: { contains: query, mode: 'insensitive' } },
      ],
    },
    take: 20,
    select: { id: true, name: true, address: true, city: true, type: true, status: true },
  });
}

export async function searchBuildings(agencyId: string, query: string) {
  if (!query.trim()) return [];
  return prisma.building.findMany({
    where: {
      agencyId,
      deletedAt: null,
      OR: [
        { name: { contains: query, mode: 'insensitive' } },
        { address: { contains: query, mode: 'insensitive' } },
        { city: { contains: query, mode: 'insensitive' } },
      ],
    },
    take: 20,
    select: { id: true, name: true, address: true, city: true, status: true },
  });
}

export async function searchContracts(agencyId: string, query: string) {
  if (!query.trim()) return [];
  return prisma.contract.findMany({
    where: {
      agencyId,
      deletedAt: null,
      reference: { contains: query, mode: 'insensitive' },
    },
    take: 20,
    select: {
      id: true,
      reference: true,
      type: true,
      status: true,
      tenant: { select: { id: true, firstName: true, lastName: true } },
      property: { select: { id: true, name: true } },
    },
  });
}
