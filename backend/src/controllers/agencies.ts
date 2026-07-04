import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getPaginationParams, paginatedResponse } from '../utils/pagination';
import { hashPassword } from '../utils/helpers';

export const list = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip, search, sortBy, sortOrder } = getPaginationParams(req.query);

    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [data, total] = await Promise.all([
      prisma.agency.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          _count: {
            select: {
              users: true,
              properties: true,
              tenants: true,
              contracts: true
            }
          }
        }
      }),
      prisma.agency.count({ where })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const agency = await prisma.agency.findFirst({
      where: { id: req.params.id },
      include: {
        _count: {
          select: {
            users: true,
            owners: true,
            tenants: true,
            buildings: true,
            properties: true,
            contracts: true,
            payments: true,
            documents: true,
            maintenanceRequests: true
          }
        }
      }
    });
    if (!agency) throw new AppError('Agency not found', 404);

    const [revenue, activeContracts, totalUnits, occupiedUnits] = await Promise.all([
      prisma.payment.aggregate({
        where: { agencyId: agency.id, deletedAt: null },
        _sum: { amount: true }
      }),
      prisma.contract.count({
        where: { agencyId: agency.id, status: 'ACTIVE', deletedAt: null }
      }),
      prisma.unit.count({
        where: { agencyId: agency.id, deletedAt: null }
      }),
      prisma.unit.count({
        where: { agencyId: agency.id, status: 'occupied', deletedAt: null }
      })
    ]);

    res.json({
      success: true,
      data: {
        ...agency,
        stats: {
          totalRevenue: revenue._sum.amount || 0,
          activeContracts,
          totalUnits,
          occupiedUnits,
          occupancyRate: totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 100) : 0
        }
      }
    });
  } catch (err) { next(err); }
};

export const create = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { password, ...data } = req.body;
    if (!password) throw new AppError('Password is required to create an agency', 400);

    const slug = data.slug || data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const existingSlug = await prisma.agency.findUnique({ where: { slug } });
    if (existingSlug) throw new AppError('An agency with this slug already exists', 409);

    const agency = await prisma.agency.create({
      data: {
        ...data,
        slug,
      }
    });

    const passwordHash = await hashPassword(password);
    await prisma.user.create({
      data: {
        email: data.email,
        firstName: 'Admin',
        lastName: data.name,
        role: 'AGENCY_ADMIN',
        agencyId: agency.id,
        passwordHash,
      }
    });

    res.status(201).json({ success: true, data: agency });
  } catch (err) { next(err); }
};

export const update = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.agency.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError('Agency not found', 404);

    const data = req.body;
    if (data.slug && data.slug !== existing.slug) {
      const slugExists = await prisma.agency.findUnique({ where: { slug: data.slug } });
      if (slugExists) throw new AppError('Slug already in use', 409);
    }

    const agency = await prisma.agency.update({
      where: { id: req.params.id },
      data
    });
    res.json({ success: true, data: agency });
  } catch (err) { next(err); }
};

export const toggleActive = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const agency = await prisma.agency.findUnique({ where: { id: req.params.id } });
    if (!agency) throw new AppError('Agency not found', 404);

    const updated = await prisma.agency.update({
      where: { id: req.params.id },
      data: { isActive: !agency.isActive }
    });
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

export const getGlobalStats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const [
      totalAgencies,
      totalUsers,
      totalProperties,
      totalTenants,
      totalContracts,
      totalRevenue,
      activeAgencies
    ] = await Promise.all([
      prisma.agency.count(),
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.property.count({ where: { deletedAt: null } }),
      prisma.tenant.count({ where: { deletedAt: null } }),
      prisma.contract.count({ where: { deletedAt: null } }),
      prisma.payment.aggregate({
        where: { deletedAt: null },
        _sum: { amount: true }
      }),
      prisma.agency.count({ where: { isActive: true } })
    ]);

    const topAgencies = await prisma.agency.findMany({
      where: { isActive: true },
      include: {
        _count: { select: { properties: true, tenants: true, contracts: true, users: true } }
      },
      orderBy: { createdAt: 'desc' },
      take: 10
    });

    res.json({
      success: true,
      data: {
        summary: {
          totalAgencies,
          activeAgencies,
          totalUsers,
          totalProperties,
          totalTenants,
          totalContracts,
          totalRevenue: totalRevenue._sum.amount || 0
        },
        topAgencies: topAgencies.map(a => ({
          id: a.id,
          name: a.name,
          slug: a.slug,
          isActive: a.isActive,
          users: a._count.users,
          properties: a._count.properties,
          tenants: a._count.tenants,
          contracts: a._count.contracts
        }))
      }
    });
  } catch (err) { next(err); }
};
