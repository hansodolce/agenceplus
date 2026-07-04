import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getPaginationParams, paginatedResponse } from '../utils/pagination';
import { getAgencyFilter } from '../middlewares/auth';
import { createNotification } from '../services/notifications';
import { NotificationType } from '@prisma/client';

export const list = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip, search, sortBy, sortOrder } = getPaginationParams(req.query);
    const { status, ownerId } = req.query;

    const where: any = { ...getAgencyFilter(req) };
    if (status) where.status = status;
    if (ownerId) where.ownerId = ownerId;

    const [data, total] = await Promise.all([
      prisma.ownerSettlement.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          owner: { select: { id: true, firstName: true, lastName: true } }
        }
      }),
      prisma.ownerSettlement.count({ where })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const settlement = await prisma.ownerSettlement.findFirst({
      where: { id: req.params.id as string, ...getAgencyFilter(req) },
      include: {
        owner: {
          select: {
            id: true, firstName: true, lastName: true, email: true, phone: true,
            bankAccount: true, bankName: true
          }
        }
      }
    });
    if (!settlement) throw new AppError('Settlement not found', 404);
    res.json({ success: true, data: settlement });
  } catch (err) { next(err); }
};

export const create = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { ownerId, periodStart, periodEnd, notes } = req.body;

    const owner = await prisma.owner.findFirst({
      where: { id: ownerId, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!owner) throw new AppError('Owner not found', 404);

    const existing = await prisma.ownerSettlement.findFirst({
      where: {
        ownerId,
        periodStart: new Date(periodStart),
        periodEnd: new Date(periodEnd),
        status: { not: 'paid' }
      }
    });
    if (existing) throw new AppError('A settlement already exists for this period', 409);

    const payments = await prisma.payment.aggregate({
      where: {
        contract: { ownerId },
        paymentDate: { gte: new Date(periodStart), lte: new Date(periodEnd) },
        ...getAgencyFilter(req),
        deletedAt: null
      },
      _sum: { amount: true, commissionAmount: true, ownerAmount: true }
    });

    const ownerProperties = await prisma.property.findMany({
      where: { ownerId, ...getAgencyFilter(req), deletedAt: null },
      select: { id: true }
    });
    const propertyIds = ownerProperties.map(p => p.id);

    const expenses = await prisma.expense.aggregate({
      where: {
        propertyId: { in: propertyIds },
        date: { gte: new Date(periodStart), lte: new Date(periodEnd) },
        ...getAgencyFilter(req),
        deletedAt: null
      },
      _sum: { amount: true }
    });

    const maintenanceCosts = await prisma.maintenanceRequest.aggregate({
      where: {
        propertyId: { in: propertyIds },
        createdAt: { gte: new Date(periodStart), lte: new Date(periodEnd) },
        ...getAgencyFilter(req),
        status: 'RESOLVED'
      },
      _sum: { cost: true }
    });

    const totalRents = payments._sum.amount || 0;
    const totalCommissions = payments._sum.commissionAmount || 0;
    const totalExpenses = (expenses._sum.amount || 0) + (maintenanceCosts._sum.cost || 0);
    const netAmount = (payments._sum.ownerAmount || 0) - totalExpenses;

    const settlement = await prisma.ownerSettlement.create({
      data: {
        ...getAgencyFilter(req),
        ownerId,
        periodStart: new Date(periodStart),
        periodEnd: new Date(periodEnd),
        totalRents,
        totalCommissions,
        totalExpenses,
        totalMaintenance: maintenanceCosts._sum.cost || 0,
        netAmount,
        status: 'pending',
        notes
      },
      include: { owner: { select: { id: true, firstName: true, lastName: true } } }
    });

    const io = (req.app as any).get('io');
    await createNotification({
      agencyId: req.agencyId,
      type: NotificationType.SETTLEMENT_READY,
      title: 'Décompte prêt',
      message: `Le décompte pour ${settlement.owner.firstName} ${settlement.owner.lastName} (${new Date(periodStart).toLocaleDateString('fr-FR')} - ${new Date(periodEnd).toLocaleDateString('fr-FR')}) est prêt`,
      data: { settlementId: settlement.id, ownerId: settlement.ownerId },
      io
    });

    res.status(201).json({ success: true, data: settlement });
  } catch (err) { next(err); }
};

export const preview = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { ownerId, periodStart, periodEnd } = req.query;
    if (!ownerId) throw new AppError('ownerId is required', 400);

    const owner = await prisma.owner.findFirst({
      where: { id: ownerId as string, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!owner) throw new AppError('Owner not found', 404);

    const existingSettlements = await prisma.ownerSettlement.findMany({
      where: { ownerId: ownerId as string },
      select: { periodStart: true, periodEnd: true }
    });

    const excludeConditions: any[] = [];
    for (const s of existingSettlements) {
      excludeConditions.push({
        paymentDate: { gte: s.periodStart, lte: s.periodEnd }
      });
    }

    const paymentWhere: any = {
      contract: { ownerId: ownerId as string },
      ...getAgencyFilter(req),
      deletedAt: null
    };

    if (periodStart && periodEnd) {
      paymentWhere.paymentDate = { gte: new Date(periodStart as string), lte: new Date(periodEnd as string) };
    }
    if (excludeConditions.length > 0) {
      paymentWhere.AND = [
        ...(paymentWhere.AND || []),
        ...excludeConditions.map(cond => ({ NOT: cond }))
      ];
    }

    const payments = await prisma.payment.aggregate({
      where: paymentWhere,
      _sum: { amount: true, commissionAmount: true, ownerAmount: true }
    });

    const ownerProperties = await prisma.property.findMany({
      where: { ownerId: ownerId as string, ...getAgencyFilter(req), deletedAt: null },
      select: { id: true }
    });
    const propertyIds = ownerProperties.map(p => p.id);

    const expenseDateFilter: any = {};
    if (periodStart) expenseDateFilter.gte = new Date(periodStart as string);
    if (periodEnd) expenseDateFilter.lte = new Date(periodEnd as string);

    const expenseWhere: any = {
      propertyId: { in: propertyIds },
      ...getAgencyFilter(req),
      deletedAt: null
    };
    if (Object.keys(expenseDateFilter).length > 0) expenseWhere.date = expenseDateFilter;

    const expenses = await prisma.expense.aggregate({
      where: expenseWhere,
      _sum: { amount: true }
    });

    const maintenanceWhere: any = {
      propertyId: { in: propertyIds },
      ...getAgencyFilter(req),
      status: 'RESOLVED'
    };
    if (Object.keys(expenseDateFilter).length > 0) maintenanceWhere.createdAt = expenseDateFilter;

    const maintenanceCosts = await prisma.maintenanceRequest.aggregate({
      where: maintenanceWhere,
      _sum: { cost: true }
    });

    const totalRents = payments._sum.amount || 0;
    const totalCommissions = payments._sum.commissionAmount || 0;
    const totalExpenses = (expenses._sum.amount || 0) + (maintenanceCosts._sum.cost || 0);
    const netAmount = (payments._sum.ownerAmount || 0) - totalExpenses;

    res.json({
      success: true,
      data: {
        totalRents,
        totalCommissions,
        totalExpenses,
        netAmount,
        suggestedStart: periodStart ? undefined : existingSettlements.length > 0
          ? undefined
          : undefined
      }
    });
  } catch (err) { next(err); }
};

export const updateStatus = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const settlement = await prisma.ownerSettlement.findFirst({
      where: { id: req.params.id as string, ...getAgencyFilter(req) }
    });
    if (!settlement) throw new AppError('Settlement not found', 404);
    if (settlement.status === 'paid') throw new AppError('Settlement is already paid', 400);

    const updated = await prisma.ownerSettlement.update({
      where: { id: req.params.id as string },
      data: {
        status: 'paid',
        paidAt: new Date()
      }
    });

    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

export const getPendingOwners = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const pendingSettlements = await prisma.ownerSettlement.findMany({
      where: { status: 'pending', ...getAgencyFilter(req) },
      include: {
        owner: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } }
      }
    });

    const settledOwnerIds = await prisma.ownerSettlement.findMany({
      where: { ...getAgencyFilter(req) },
      select: { ownerId: true },
      distinct: ['ownerId']
    });
    const settledIds = new Set(settledOwnerIds.map(s => s.ownerId));

    const ownersWithPayments = await prisma.owner.findMany({
      where: {
        ...getAgencyFilter(req),
        deletedAt: null,
        id: { notIn: Array.from(settledIds) },
        contracts: { some: { payments: { some: { deletedAt: null } } } }
      },
      select: {
        id: true, firstName: true, lastName: true, phone: true, email: true,
        contracts: {
          where: { deletedAt: null },
          select: {
            payments: {
              where: { deletedAt: null },
              select: { ownerAmount: true, amount: true, commissionAmount: true }
            }
          }
        }
      }
    });

    const unsortedOwners = ownersWithPayments.map(o => {
      const totalOwnerPayments = o.contracts.reduce((sum, c) =>
        sum + c.payments.reduce((s, p) => s + p.ownerAmount, 0), 0);
      const totalPayments = o.contracts.reduce((sum, c) =>
        sum + c.payments.reduce((s, p) => s + p.amount, 0), 0);
      return {
        id: o.id,
        firstName: o.firstName,
        lastName: o.lastName,
        phone: o.phone,
        email: o.email,
        totalPayments,
        totalOwnerPayments,
        totalSettled: 0,
        pendingAmount: totalOwnerPayments,
        hasPendingSettlement: false
      };
    }).filter(o => o.pendingAmount > 0);

    const pendingOwnersMap = new Map<string, any>();
    for (const s of pendingSettlements) {
      const key = s.owner.id;
      if (!pendingOwnersMap.has(key)) {
        pendingOwnersMap.set(key, {
          id: s.owner.id,
          firstName: s.owner.firstName,
          lastName: s.owner.lastName,
          phone: s.owner.phone,
          email: s.owner.email,
          totalPayments: 0,
          totalOwnerPayments: 0,
          totalSettled: 0,
          pendingAmount: 0,
          hasPendingSettlement: true
        });
      }
      const entry = pendingOwnersMap.get(key)!;
      entry.totalSettled += s.totalRents;
      entry.pendingAmount += s.netAmount;
    }

    const merged = Array.from(pendingOwnersMap.values());
    for (const o of unsortedOwners) {
      const existing = pendingOwnersMap.get(o.id);
      if (!existing) {
        merged.push(o);
      }
    }

    merged.sort((a, b) => b.pendingAmount - a.pendingAmount);

    res.json({ success: true, data: merged });
  } catch (err) { next(err); }
};

export const getReport = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const settlement = await prisma.ownerSettlement.findFirst({
      where: { id: req.params.id as string, ...getAgencyFilter(req) },
      include: {
        owner: {
          select: { id: true, firstName: true, lastName: true, email: true, phone: true, cin: true, address: true, bankAccount: true, bankName: true }
        }
      }
    });
    if (!settlement) throw new AppError('Settlement not found', 404);

    const ownerProperties = await prisma.property.findMany({
      where: { ownerId: settlement.ownerId, ...getAgencyFilter(req), deletedAt: null },
      select: { id: true }
    });
    const propertyIds = ownerProperties.map(p => p.id);

    const [payments, expenses, maintenance] = await Promise.all([
      prisma.payment.findMany({
        where: {
          contract: { ownerId: settlement.ownerId },
          paymentDate: { gte: settlement.periodStart, lte: settlement.periodEnd },
          ...getAgencyFilter(req),
          deletedAt: null
        },
        include: {
          tenant: { select: { firstName: true, lastName: true } },
          contract: { select: { reference: true } }
        },
        orderBy: { paymentDate: 'asc' }
      }),
      prisma.expense.findMany({
        where: {
          propertyId: { in: propertyIds },
          date: { gte: settlement.periodStart, lte: settlement.periodEnd },
          ...getAgencyFilter(req),
          deletedAt: null
        },
        orderBy: { date: 'asc' }
      }),
      prisma.maintenanceRequest.findMany({
        where: {
          propertyId: { in: propertyIds },
          createdAt: { gte: settlement.periodStart, lte: settlement.periodEnd },
          ...getAgencyFilter(req),
          status: 'RESOLVED'
        },
        orderBy: { createdAt: 'asc' }
      })
    ]);

    res.json({ success: true, data: { settlement, payments, expenses, maintenance } });
  } catch (err) { next(err); }
};

export const getAvailableMonths = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { ownerId } = req.query;
    if (!ownerId) throw new AppError('ownerId is required', 400);

    const existingSettlements = await prisma.ownerSettlement.findMany({
      where: { ownerId: ownerId as string },
      select: { periodStart: true, periodEnd: true }
    });

    const excludeConditions: any[] = [];
    for (const s of existingSettlements) {
      excludeConditions.push({
        paymentDate: { gte: s.periodStart, lte: s.periodEnd }
      });
    }

    const paymentWhere: any = {
      contract: { ownerId: ownerId as string },
      ...getAgencyFilter(req),
      deletedAt: null
    };
    if (excludeConditions.length > 0) {
      paymentWhere.AND = excludeConditions.map(cond => ({ NOT: cond }));
    }

    const payments = await prisma.payment.findMany({
      where: paymentWhere,
      select: { paymentDate: true, amount: true, commissionAmount: true, ownerAmount: true },
      orderBy: { paymentDate: 'asc' }
    });

    const monthMap = new Map<string, { month: number; year: number; totalRents: number; totalCommissions: number; netAmount: number }>();
    for (const p of payments) {
      const key = `${p.paymentDate.getFullYear()}-${p.paymentDate.getMonth()}`;
      const existing = monthMap.get(key) || {
        month: p.paymentDate.getMonth(),
        year: p.paymentDate.getFullYear(),
        totalRents: 0,
        totalCommissions: 0,
        netAmount: 0
      };
      existing.totalRents += p.amount;
      existing.totalCommissions += p.commissionAmount;
      existing.netAmount += p.ownerAmount;
      monthMap.set(key, existing);
    }

    const months = Array.from(monthMap.values()).sort((a, b) => b.year - a.year || b.month - a.month);

    res.json({ success: true, data: months });
  } catch (err) { next(err); }
};

export const getSettlementStats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { startDate, endDate, ownerId } = req.query;

    const where: any = { ...getAgencyFilter(req) };
    if (ownerId) where.ownerId = ownerId;
    if (startDate || endDate) {
      where.periodStart = {};
      if (startDate) where.periodStart.gte = new Date(startDate as string);
      if (endDate) where.periodStart.lte = new Date(endDate as string);
    }

    const [stats, byStatus, recent] = await Promise.all([
      prisma.ownerSettlement.aggregate({
        where,
        _sum: { totalRents: true, totalCommissions: true, totalExpenses: true, netAmount: true },
        _avg: { netAmount: true },
        _count: true
      }),
      prisma.ownerSettlement.groupBy({
        by: ['status'],
        where,
        _sum: { netAmount: true },
        _count: true
      }),
      prisma.ownerSettlement.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { owner: { select: { id: true, firstName: true, lastName: true } } }
      })
    ]);

    res.json({
      success: true,
      data: {
        summary: {
          totalSettlements: stats._count,
          totalRents: stats._sum.totalRents || 0,
          totalCommissions: stats._sum.totalCommissions || 0,
          totalExpenses: stats._sum.totalExpenses || 0,
          totalNetAmount: stats._sum.netAmount || 0,
          averageNetAmount: stats._avg.netAmount || 0
        },
        byStatus: byStatus.map(s => ({
          status: s.status,
          total: s._sum.netAmount || 0,
          count: s._count
        })),
        recent
      }
    });
  } catch (err) { next(err); }
};
