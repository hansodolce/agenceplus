import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getPaginationParams, paginatedResponse } from '../utils/pagination';
import { getAgencyFilter } from '../middlewares/auth';

export const list = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip, search, sortBy, sortOrder } = getPaginationParams(req.query);
    const { type } = req.query;

    const where: any = { ...getAgencyFilter(req) };
    if (type) where.type = type;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
        { email: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [data, total] = await Promise.all([
      prisma.maintenanceProvider.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: { _count: { select: { requests: true } } }
      }),
      prisma.maintenanceProvider.count({ where })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const provider = await prisma.maintenanceProvider.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req) },
      include: {
        requests: {
          orderBy: { createdAt: 'desc' },
          take: 20
        }
      }
    });
    if (!provider) throw new AppError('Provider not found', 404);
    res.json({ success: true, data: provider });
  } catch (err) { next(err); }
};

export const create = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = req.body;
    const provider = await prisma.maintenanceProvider.create({
      data: { ...data, agencyId: req.agencyId }
    });
    res.status(201).json({ success: true, data: provider });
  } catch (err) { next(err); }
};

export const update = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.maintenanceProvider.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req) }
    });
    if (!existing) throw new AppError('Provider not found', 404);

    const provider = await prisma.maintenanceProvider.update({
      where: { id: req.params.id },
      data: req.body
    });
    res.json({ success: true, data: provider });
  } catch (err) { next(err); }
};

export const remove = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.maintenanceProvider.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req) },
      include: { _count: { select: { requests: true } } }
    });
    if (!existing) throw new AppError('Provider not found', 404);
    if (existing._count.requests > 0) throw new AppError('Cannot delete provider with assigned requests', 400);

    await prisma.maintenanceProvider.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Provider deleted successfully' });
  } catch (err) { next(err); }
};

export const getProviderStats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const provider = await prisma.maintenanceProvider.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req) }
    });
    if (!provider) throw new AppError('Provider not found', 404);

    const [totalJobs, completedJobs, totalCost, averageRating] = await Promise.all([
      prisma.maintenanceRequest.count({ where: { providerId: provider.id } }),
      prisma.maintenanceRequest.count({
        where: { providerId: provider.id, status: { in: ['RESOLVED', 'CLOSED'] } }
      }),
      prisma.maintenanceRequest.aggregate({
        where: { providerId: provider.id, status: { in: ['RESOLVED', 'CLOSED'] } },
        _sum: { cost: true }
      }),
      prisma.maintenanceRequest.aggregate({
        where: { providerId: provider.id, status: 'RESOLVED' },
        _avg: { cost: true }
      })
    ]);

    res.json({
      success: true,
      data: {
        name: provider.name,
        type: provider.type,
        rating: provider.rating,
        totalJobs,
        completedJobs,
        pendingJobs: totalJobs - completedJobs,
        completionRate: totalJobs > 0 ? Math.round((completedJobs / totalJobs) * 100) : 0,
        totalRevenue: totalCost._sum.cost || 0,
        averageJobCost: averageRating._avg.cost || 0,
        isActive: provider.isActive
      }
    });
  } catch (err) { next(err); }
};
