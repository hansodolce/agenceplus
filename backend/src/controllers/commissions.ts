import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getPaginationParams, paginatedResponse } from '../utils/pagination';
import { getAgencyFilter } from '../middlewares/auth';

export const list = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip, search, sortBy, sortOrder } = getPaginationParams(req.query);
    const { type, startDate, endDate } = req.query;

    const where: any = { ...getAgencyFilter(req) };
    if (type) where.type = type;
    if (startDate || endDate) {
      where.calculatedAt = {};
      if (startDate) where.calculatedAt.gte = new Date(startDate as string);
      if (endDate) where.calculatedAt.lte = new Date(endDate as string);
    }

    const [data, total] = await Promise.all([
      prisma.commission.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          contract: { select: { id: true, reference: true } },
          payment: { select: { id: true, receiptNumber: true, amount: true } }
        }
      }),
      prisma.commission.count({ where })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const commission = await prisma.commission.findFirst({
      where: { id: req.params.id as string, ...getAgencyFilter(req) },
      include: {
        contract: {
          include: {
            tenant: { select: { id: true, firstName: true, lastName: true } },
            property: { select: { id: true, name: true } }
          }
        },
        payment: { include: { tenant: { select: { id: true, firstName: true, lastName: true } } } }
      }
    });
    if (!commission) throw new AppError('Commission not found', 404);
    res.json({ success: true, data: commission });
  } catch (err) { next(err); }
};

export const getCommissionStats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { startDate, endDate } = req.query;

    const dateFilter: any = { ...getAgencyFilter(req) };
    if (startDate || endDate) {
      dateFilter.calculatedAt = {};
      if (startDate) dateFilter.calculatedAt.gte = new Date(startDate as string);
      if (endDate) dateFilter.calculatedAt.lte = new Date(endDate as string);
    }

    const [totalStats, byType, allByDate, recentCommissions] = await Promise.all([
      prisma.commission.aggregate({
        where: dateFilter,
        _sum: { amount: true },
        _avg: { rate: true },
        _count: true
      }),
      prisma.commission.groupBy({
        by: ['type'],
        where: dateFilter,
        _sum: { amount: true },
        _count: true
      }),
      prisma.commission.groupBy({
        by: ['calculatedAt'],
        where: dateFilter,
        _sum: { amount: true },
        _count: true,
        orderBy: { calculatedAt: 'desc' },
      }),
      prisma.commission.findMany({
        where: dateFilter,
        orderBy: { calculatedAt: 'desc' },
        take: 5,
        include: {
          contract: { select: { reference: true } },
          payment: { select: { receiptNumber: true } }
        }
      })
    ]);

    // Build simple monthly trend from grouped data
    const monthMap = new Map<string, number>();
    (allByDate as any[]).forEach((row) => {
      const monthKey = new Date(row.calculatedAt).toISOString().substring(0, 7);
      monthMap.set(monthKey, (monthMap.get(monthKey) ?? 0) + (row._sum?.amount ?? 0));
    });
    const monthlyTrend = Array.from(monthMap.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 12)
      .map(([month, total]) => ({ month, total }));

    res.json({
      success: true,
      data: {
        summary: {
          totalCommission: totalStats._sum.amount || 0,
          averageRate: totalStats._avg.rate || 0,
          totalTransactions: totalStats._count
        },
        byType: byType.map(t => ({
          type: t.type,
          total: t._sum.amount || 0,
          count: t._count
        })),
        monthlyTrend,
        recent: recentCommissions
      }
    });
  } catch (err) { next(err); }
};
