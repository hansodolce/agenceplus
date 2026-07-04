import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getPaginationParams, paginatedResponse } from '../utils/pagination';
import { getAgencyFilter } from '../middlewares/auth';
import { createNotification } from '../services/notifications';
import { generateReceiptNumber, calculateLateDays, calculateLateFee } from '../utils/helpers';
import { PaymentStatus } from '../types';

async function autoCreateOrUpdateSettlement(agencyId: string, ownerId: string, paymentDate: Date, amount: number, commissionAmount: number) {
  const year = paymentDate.getFullYear();
  const month = paymentDate.getMonth();
  const periodStart = new Date(year, month, 1);
  const periodEnd = new Date(year, month + 1, 0);

  const existing = await prisma.ownerSettlement.findFirst({
    where: { agencyId, ownerId, periodStart, periodEnd, status: 'pending' }
  });

  if (existing) {
    await prisma.ownerSettlement.update({
      where: { id: existing.id },
      data: {
        totalRents: existing.totalRents + amount,
        totalCommissions: existing.totalCommissions + commissionAmount,
        netAmount: existing.netAmount + (amount - commissionAmount),
      }
    });
  } else {
    const ownerProperties = await prisma.property.findMany({
      where: { ownerId, agencyId, deletedAt: null },
      select: { id: true }
    });
    const propertyIds = ownerProperties.map(p => p.id);

    const [expensesAgg, maintenanceAgg] = await Promise.all([
      prisma.expense.aggregate({
        where: { propertyId: { in: propertyIds }, date: { gte: periodStart, lte: periodEnd }, agencyId, deletedAt: null },
        _sum: { amount: true }
      }),
      prisma.maintenanceRequest.aggregate({
        where: { propertyId: { in: propertyIds }, createdAt: { gte: periodStart, lte: periodEnd }, agencyId, status: 'RESOLVED' },
        _sum: { cost: true }
      })
    ]);

    const totalExpenses = (expensesAgg._sum.amount || 0) + (maintenanceAgg._sum.cost || 0);

    await prisma.ownerSettlement.create({
      data: {
        agencyId,
        ownerId,
        periodStart,
        periodEnd,
        totalRents: amount,
        totalCommissions: commissionAmount,
        totalExpenses,
        totalMaintenance: maintenanceAgg._sum.cost || 0,
        netAmount: amount - commissionAmount - totalExpenses,
        status: 'pending',
      }
    });
  }
}

export const list = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip, search, sortBy, sortOrder } = getPaginationParams(req.query);

    const where: any = { ...getAgencyFilter(req), deletedAt: null };
    if (search) {
      where.OR = [
        { receiptNumber: { contains: search, mode: 'insensitive' } },
        { reference: { contains: search, mode: 'insensitive' } },
        { contract: { reference: { contains: search, mode: 'insensitive' } } },
        { tenant: { firstName: { contains: search, mode: 'insensitive' } } },
        { tenant: { lastName: { contains: search, mode: 'insensitive' } } }
      ];
    }

    const [data, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          tenant: { select: { id: true, firstName: true, lastName: true } },
          contract: { select: { id: true, reference: true } },
          rent: { select: { id: true, dueDate: true, amountDue: true } }
        }
      }),
      prisma.payment.count({ where })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const payment = await prisma.payment.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null },
      include: {
        tenant: true,
        contract: {
          include: {
            property: { select: { id: true, name: true } },
            unit: { select: { id: true, name: true } }
          }
        },
        rent: true
      }
    });
    if (!payment) throw new AppError('Payment not found', 404);
    res.json({ success: true, data: payment });
  } catch (err) { next(err); }
};

export const create = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = req.body;

    const contract = await prisma.contract.findFirst({
      where: { id: data.contractId, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!contract) throw new AppError('Contract not found', 404);

    const agency = await prisma.agency.findUnique({ where: { id: req.agencyId } });
    if (!agency) throw new AppError('Agency not found', 404);

    const year = new Date().getFullYear();
    const lastPayment = await prisma.payment.findFirst({
      where: { ...getAgencyFilter(req), receiptNumber: { startsWith: `RCP-${agency.slug.toUpperCase()}-${year}` } },
      orderBy: { createdAt: 'desc' }
    });
    let sequence = 1;
    if (lastPayment?.receiptNumber) {
      const parts = lastPayment.receiptNumber.split('-');
      sequence = parseInt(parts[parts.length - 1]) + 1;
    }
    const receiptNumber = generateReceiptNumber(agency.slug, year, sequence);

    let rentToPay = null;
    if (data.rentId) {
      rentToPay = await prisma.rent.findFirst({
        where: { id: data.rentId, contractId: data.contractId, ...getAgencyFilter(req) }
      });
      if (!rentToPay) throw new AppError('Rent record not found', 404);
    } else {
      rentToPay = await prisma.rent.findFirst({
        where: {
          contractId: data.contractId,
          ...getAgencyFilter(req),
          status: { in: [PaymentStatus.PENDING, PaymentStatus.OVERDUE, PaymentStatus.PARTIALLY_PAID] },
          dueDate: { lte: data.paymentDate ? new Date(data.paymentDate) : new Date() }
        },
        orderBy: { dueDate: 'asc' }
      });
    }

    const commissionRate = contract.commissionPercent || 0;
    const commissionAmount = data.commissionAmount ?? (data.amount * commissionRate / 100);
    const ownerAmount = data.ownerAmount ?? (data.amount - commissionAmount - (data.fees || 0));

    const payment = await prisma.payment.create({
      data: {
        agencyId: req.agencyId,
        contractId: data.contractId,
        tenantId: data.tenantId || contract.tenantId,
        rentId: rentToPay?.id || null,
        amount: data.amount,
        method: data.method,
        reference: data.reference,
        paymentDate: new Date(data.paymentDate),
        fees: data.fees || 0,
        commissionAmount,
        ownerAmount,
        notes: data.notes,
        receiptNumber
      },
      include: {
        tenant: { select: { id: true, firstName: true, lastName: true } },
        contract: { select: { id: true, reference: true } }
      }
    });

    if (rentToPay) {
      const newAmountPaid = rentToPay.amountPaid + data.amount;
      const newStatus = newAmountPaid >= rentToPay.amountDue ? PaymentStatus.PAID
        : newAmountPaid > 0 ? PaymentStatus.PARTIALLY_PAID
        : PaymentStatus.PENDING;
      const lateDays = calculateLateDays(rentToPay.dueDate);
      const lateFee = calculateLateFee(rentToPay.amountDue, lateDays);

      await prisma.rent.update({
        where: { id: rentToPay.id },
        data: {
          amountPaid: newAmountPaid,
          status: newStatus,
          lateDays,
          lateFee,
          paidAt: newStatus === PaymentStatus.PAID ? new Date() : undefined
        }
      });
    }

    await prisma.commission.create({
      data: {
        agencyId: req.agencyId,
        contractId: data.contractId,
        paymentId: payment.id,
        type: 'management',
        amount: commissionAmount,
        rate: commissionRate,
        description: `Commission for payment ${receiptNumber}`
      }
    });

    const io = (req.app as any).get('io');
    createNotification({
      agencyId: req.agencyId,
      type: 'PAYMENT_RECEIVED',
      title: 'Paiement reçu',
      message: `Paiement de ${data.amount.toLocaleString('fr-FR')} FCFA - ${receiptNumber}`,
      data: { paymentId: payment.id, amount: data.amount, receiptNumber },
      io,
    });

    if (contract.ownerId) {
      await autoCreateOrUpdateSettlement(req.agencyId, contract.ownerId, payment.paymentDate, payment.amount, payment.commissionAmount);
    }

    res.status(201).json({ success: true, data: payment });
  } catch (err) { next(err); }
};

export const remove = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.payment.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!existing) throw new AppError('Payment not found', 404);

    await prisma.payment.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date() }
    });

    if (existing.rentId) {
      const rent = await prisma.rent.findUnique({ where: { id: existing.rentId } });
      if (rent) {
        const newAmountPaid = Math.max(0, rent.amountPaid - existing.amount);
        const newStatus = newAmountPaid <= 0 ? PaymentStatus.PENDING
          : newAmountPaid >= rent.amountDue ? PaymentStatus.PAID
          : PaymentStatus.PARTIALLY_PAID;

        await prisma.rent.update({
          where: { id: existing.rentId },
          data: {
            amountPaid: newAmountPaid,
            status: newStatus,
            paidAt: newStatus === PaymentStatus.PAID ? rent.paidAt : null
          }
        });
      }
    }

    await prisma.commission.updateMany({
      where: { paymentId: existing.id },
      data: { deletedAt: new Date() }
    });

    res.json({ success: true, message: 'Payment deleted successfully' });
  } catch (err) { next(err); }
};

export const getPaymentStats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { startDate, endDate } = req.query;
    const dateFilter: any = { ...getAgencyFilter(req), deletedAt: null };
    if (startDate || endDate) {
      dateFilter.paymentDate = {};
      if (startDate) dateFilter.paymentDate.gte = new Date(startDate as string);
      if (endDate) dateFilter.paymentDate.lte = new Date(endDate as string);
    }

    const [totalStats, byMethod, monthlyStats] = await Promise.all([
      prisma.payment.aggregate({
        where: dateFilter,
        _sum: { amount: true, fees: true, commissionAmount: true, ownerAmount: true },
        _count: true
      }),
      prisma.payment.groupBy({
        by: ['method'],
        where: dateFilter,
        _sum: { amount: true },
        _count: true
      }),
      prisma.$queryRaw`
        SELECT
          DATE_TRUNC('month', "paymentDate") as month,
          SUM(amount) as total,
          COUNT(*) as count
        FROM "Payment"
        WHERE "agencyId"::TEXT = ${req.agencyId}
          AND "deletedAt" IS NULL
          AND "paymentDate" >= DATE_TRUNC('month', NOW()) - INTERVAL '11 months'
        GROUP BY month
        ORDER BY month DESC
        LIMIT 12
      `
    ]);

    res.json({
      success: true,
      data: {
        summary: {
          totalAmount: totalStats._sum.amount || 0,
          totalFees: totalStats._sum.fees || 0,
          totalCommission: totalStats._sum.commissionAmount || 0,
          totalOwnerAmount: totalStats._sum.ownerAmount || 0,
          totalTransactions: totalStats._count
        },
        byMethod: byMethod.map(m => ({
          method: m.method,
          total: m._sum.amount || 0,
          count: m._count
        })),
        monthlyTrend: monthlyStats
      }
    });
  } catch (err) { next(err); }
};

export const exportPayments = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { startDate, endDate, format } = req.query;

    const where: any = { ...getAgencyFilter(req), deletedAt: null };
    if (startDate || endDate) {
      where.paymentDate = {};
      if (startDate) where.paymentDate.gte = new Date(startDate as string);
      if (endDate) where.paymentDate.lte = new Date(endDate as string);
    }

    const payments = await prisma.payment.findMany({
      where,
      orderBy: { paymentDate: 'desc' },
      include: {
        tenant: { select: { firstName: true, lastName: true, phone: true } },
        contract: { select: { reference: true } }
      }
    });

    const exportData = payments.map(p => ({
      receiptNumber: p.receiptNumber,
      date: p.paymentDate.toISOString().split('T')[0],
      tenant: `${p.tenant.firstName} ${p.tenant.lastName}`,
      contract: p.contract.reference,
      amount: p.amount,
      method: p.method,
      commission: p.commissionAmount,
      ownerAmount: p.ownerAmount,
      fees: p.fees,
      reference: p.reference
    }));

    const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    const totalCommission = payments.reduce((sum, p) => sum + p.commissionAmount, 0);

    res.json({
      success: true,
      data: {
        records: exportData,
        metadata: {
          totalRecords: exportData.length,
          totalAmount,
          totalCommission,
          period: {
            start: startDate || 'all',
            end: endDate || 'all'
          },
          generatedAt: new Date().toISOString(),
          format: format || 'json'
        }
      }
    });
  } catch (err) { next(err); }
};
