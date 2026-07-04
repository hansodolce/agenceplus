import { Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getAgencyFilter } from '../middlewares/auth';
import { createNotification } from '../services/notifications';
import { NotificationType } from '@prisma/client';

function endOfDay(dateStr: string): Date {
  const d = new Date(dateStr);
  d.setHours(23, 59, 59, 999);
  return d;
}

export const getKPIs = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { startDate, endDate } = req.query;
    const { agencyId } = getAgencyFilter(req);

    const dateFilter: any = { agencyId, deletedAt: null };
    const paymentDateFilter: any = { agencyId, deletedAt: null };
    if (startDate || endDate) {
      const range: any = {};
      if (startDate) range.gte = new Date(startDate as string);
      if (endDate) range.lte = endOfDay(endDate as string);
      paymentDateFilter.paymentDate = range;
    }

    const [
      totalRevenue,
      totalExpenses,
      totalCommissions,
      rentsCollected,
      unpaidRents,
      activeContracts,
      totalUnits,
      occupiedUnits,
      totalSettlements,
      totalCautions
    ] = await Promise.all([
      prisma.payment.aggregate({
        where: paymentDateFilter,
        _sum: { amount: true }
      }),
      prisma.expense.aggregate({
        where: { ...dateFilter, ...(startDate || endDate ? { date: paymentDateFilter.paymentDate } : {}) },
        _sum: { amount: true }
      }),
      prisma.commission.aggregate({
        where: { agencyId, ...(startDate || endDate ? { payment: { paymentDate: paymentDateFilter.paymentDate } } : {}) },
        _sum: { amount: true }
      }),
      prisma.rent.aggregate({
        where: {
          agencyId,
          status: 'PAID',
          ...(startDate || endDate ? { dueDate: paymentDateFilter.paymentDate } : {})
        },
        _sum: { amountPaid: true }
      }),
      prisma.rent.aggregate({
        where: {
          agencyId,
          status: { in: ['PENDING', 'OVERDUE'] },
          ...(startDate || endDate ? { dueDate: paymentDateFilter.paymentDate } : {})
        },
        _sum: { amountDue: true, amountPaid: true }
      }),
      prisma.contract.count({
        where: { agencyId, status: 'ACTIVE', deletedAt: null }
      }),
      prisma.unit.count({ where: { agencyId, deletedAt: null } }),
      prisma.unit.count({ where: { agencyId, status: 'occupied', deletedAt: null } }),
      prisma.ownerSettlement.aggregate({
        where: {
          agencyId,
          ...(startDate || endDate ? {
            periodStart: { lte: endDate ? endOfDay(endDate as string) : new Date() },
            periodEnd: { gte: startDate ? new Date(startDate as string) : new Date(0) }
          } : {})
        },
        _sum: { netAmount: true }
      }),
      prisma.contract.aggregate({
        where: { agencyId, status: 'ACTIVE', deletedAt: null },
        _sum: { depositAmount: true, depositRefundAmount: true } as any
      })
    ]);

    const revenue = totalRevenue._sum.amount || 0;
    const expenses = totalExpenses._sum.amount || 0;
    const commissions = totalCommissions._sum.amount || 0;
    const collected = rentsCollected._sum.amountPaid || 0;
    const unpaid = (unpaidRents._sum.amountDue || 0) - (unpaidRents._sum.amountPaid || 0);
    const occupancyRate = totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 100) : 0;

    const [totalTenants, totalOwners] = await Promise.all([
      prisma.tenant.count({ where: { agencyId, deletedAt: null, isActive: true } }),
      prisma.owner.count({ where: { agencyId, deletedAt: null, isActive: true } }),
    ]);

    res.json({
      success: true,
      data: {
        revenue,
        expenses,
        commissions,
        profit: revenue - expenses - commissions,
        collectedRents: collected,
        unpaidRents: Math.max(0, unpaid),
        totalSettled: totalSettlements._sum.netAmount || 0,
        totalDeposits: (((totalCautions as any)._sum?.depositAmount || 0) - ((totalCautions as any)._sum?.depositRefundAmount || 0)),
        activeContracts,
        occupancyRate,
        totalTenants,
        totalOwners,
        totalProperties: totalUnits
      }
    });
  } catch (err) { next(err); }
};

export const getRevenueChart = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const months = Math.min(36, Math.max(1, parseInt(req.query.months as string) || 12));
    const { agencyId } = getAgencyFilter(req);

    const payments = await prisma.$queryRaw`
      SELECT
        DATE_TRUNC('month', "paymentDate") as month,
        SUM(amount) as revenue,
        SUM("commissionAmount") as commissions,
        SUM("ownerAmount") as ownerAmount
      FROM "Payment"
      WHERE "agencyId" = ${agencyId}::TEXT
        AND "deletedAt" IS NULL
        AND "paymentDate" >= DATE_TRUNC('month', NOW()) - make_interval(months => ${months}::int)
      GROUP BY month
      ORDER BY month ASC
    `;

    res.json({ success: true, data: payments });
  } catch (err) { next(err); }
};

export const getOccupancyChart = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const months = Math.min(36, Math.max(1, parseInt(req.query.months as string) || 12));
    const { agencyId } = getAgencyFilter(req);

    const data = await prisma.$queryRaw`
      SELECT
        month,
        total_units,
        occupied_units,
        CASE WHEN total_units > 0 THEN ROUND((occupied_units::decimal / total_units) * 100, 1) ELSE 0 END as rate
      FROM (
        SELECT
          DATE_TRUNC('month', d) as month,
          (SELECT COUNT(*) FROM "Unit" WHERE "agencyId" = ${agencyId}::TEXT AND "deletedAt" IS NULL AND "createdAt" <= (DATE_TRUNC('month', d) + INTERVAL '1 month' - INTERVAL '1 day')) as total_units,
          (SELECT COUNT(*) FROM "Unit" WHERE "agencyId" = ${agencyId}::TEXT AND "deletedAt" IS NULL AND "status" = 'occupied' AND "createdAt" <= (DATE_TRUNC('month', d) + INTERVAL '1 month' - INTERVAL '1 day')) as occupied_units
        FROM GENERATE_SERIES(
          DATE_TRUNC('month', NOW()) - make_interval(months => ${months}::int),
          DATE_TRUNC('month', NOW()),
          INTERVAL '1 month'
        ) AS d
      ) subq
      ORDER BY month ASC
    `;

    res.json({ success: true, data });
  } catch (err) { next(err); }
};

export const getPaymentChart = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { agencyId } = getAgencyFilter(req);

    const [byStatus, monthly] = await Promise.all([
      prisma.rent.groupBy({
        by: ['status'],
        where: { agencyId },
        _count: true,
        _sum: { amountDue: true, amountPaid: true }
      }),
      prisma.$queryRaw`
        SELECT
          DATE_TRUNC('month', "dueDate") as month,
          SUM("amountDue") as total_due,
          SUM("amountPaid") as total_paid
        FROM "Rent"
        WHERE "agencyId" = ${agencyId}::TEXT
          AND "dueDate" >= DATE_TRUNC('month', NOW()) - INTERVAL '11 months'
        GROUP BY month
        ORDER BY month ASC
      `
    ]);

    res.json({
      success: true,
      data: {
        byStatus: byStatus.map(s => ({
          status: s.status,
          count: s._count,
          amountDue: s._sum.amountDue || 0,
          amountPaid: s._sum.amountPaid || 0
        })),
        monthlyTrend: monthly
      }
    });
  } catch (err) { next(err); }
};

export const getPropertyDistribution = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { agencyId } = getAgencyFilter(req);

    const [byType, byStatus] = await Promise.all([
      prisma.property.groupBy({
        by: ['type'],
        where: { agencyId, deletedAt: null },
        _count: true
      }),
      prisma.property.groupBy({
        by: ['status'],
        where: { agencyId, deletedAt: null },
        _count: true
      })
    ]);

    const buildingUnits = await prisma.unit.groupBy({
      by: ['type'],
      where: { agencyId, deletedAt: null },
      _count: true
    });

    res.json({
      success: true,
      data: {
        propertiesByType: byType.map(t => ({ type: t.type, count: t._count })),
        propertiesByStatus: byStatus.map(s => ({ status: s.status, count: s._count })),
        unitsByType: buildingUnits.map(u => ({ type: u.type, count: u._count }))
      }
    });
  } catch (err) { next(err); }
};

async function checkAndCreateNotifications(agencyId: string, req: AuthRequest) {
  const now = new Date();

  const overdueRents = await prisma.rent.findMany({
    where: { agencyId, dueDate: { lt: now }, status: 'PENDING' },
    include: { contract: { include: { tenant: { select: { id: true, firstName: true, lastName: true } } } } }
  });

  for (const rent of overdueRents) {
    const existing = await prisma.notification.findFirst({
      where: { agencyId, type: NotificationType.PAYMENT_OVERDUE, isRead: false, data: { equals: { rentId: rent.id } } }
    });
    if (!existing) {
      const tenantName = rent.contract?.tenant ? `${rent.contract.tenant.firstName} ${rent.contract.tenant.lastName}` : 'Locataire';
      await createNotification({
        agencyId,
        type: NotificationType.PAYMENT_OVERDUE,
        title: 'Paiement en retard',
        message: `Paiement du loyer de ${rent.amountDue} FCFA en retard (${tenantName})`,
        data: { rentId: rent.id, contractId: rent.contractId },
        io: (req.app as any).get('io')
      });
    }
  }

  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
  const expiringContracts = await prisma.contract.findMany({
    where: { agencyId, status: 'ACTIVE', endDate: { lte: thirtyDaysFromNow } },
    include: { tenant: { select: { id: true, firstName: true, lastName: true } } }
  });

  for (const contract of expiringContracts) {
    const existing = await prisma.notification.findFirst({
      where: { agencyId, type: NotificationType.CONTRACT_EXPIRING, isRead: false, data: { equals: { contractId: contract.id } } }
    });
    if (!existing) {
      const tenantName = contract.tenant ? `${contract.tenant.firstName} ${contract.tenant.lastName}` : 'Locataire';
      await createNotification({
        agencyId,
        type: NotificationType.CONTRACT_EXPIRING,
        title: 'Contrat expirant',
        message: `Le contrat ${contract.reference} (${tenantName}) expire le ${contract.endDate.toLocaleDateString('fr-FR')}`,
        data: { contractId: contract.id },
        io: (req.app as any).get('io')
      });
    }
  }
}

export const getRecentActivity = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { agencyId } = getAgencyFilter(req);
    const limit = parseInt(req.query.limit as string) || 10;

    await checkAndCreateNotifications(agencyId, req);

    const [recentPayments, recentContracts, recentMaintenance, recentNotifications] = await Promise.all([
      prisma.payment.findMany({
        where: { agencyId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: {
          tenant: { select: { firstName: true, lastName: true } },
          contract: { select: { reference: true } }
        }
      }),
      prisma.contract.findMany({
        where: { agencyId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: {
          tenant: { select: { firstName: true, lastName: true } },
          property: { select: { name: true } }
        }
      }),
      prisma.maintenanceRequest.findMany({
        where: { agencyId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: { provider: { select: { name: true } } }
      }),
      prisma.notification.findMany({
        where: { agencyId, isRead: false },
        orderBy: { createdAt: 'desc' },
        take: limit
      })
    ]);

    const activity = [
      ...recentPayments.map(p => ({
        type: 'payment' as const,
        id: p.id,
        description: `Payment of ${p.amount} from ${p.tenant.firstName} ${p.tenant.lastName}`,
        date: p.createdAt,
        reference: p.receiptNumber
      })),
      ...recentContracts.map(c => ({
        type: 'contract' as const,
        id: c.id,
        description: `Contract ${c.reference} with ${c.tenant.firstName} ${c.tenant.lastName}`,
        date: c.createdAt,
        reference: c.reference
      })),
      ...recentMaintenance.map(m => ({
        type: 'maintenance' as const,
        id: m.id,
        description: `Maintenance: ${m.title} (${m.status})`,
        date: m.createdAt,
        reference: null
      })),
      ...recentNotifications.map(n => ({
        type: 'notification' as const,
        id: n.id,
        description: n.title,
        date: n.createdAt,
        reference: null
      }))
    ].sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, limit);

    res.json({
      success: true,
      data: {
        activity,
        unreadNotifications: recentNotifications.length
      }
    });
  } catch (err) { next(err); }
};
