import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getPaginationParams, paginatedResponse } from '../utils/pagination';
import { getAgencyFilter } from '../middlewares/auth';
import { createNotification } from '../services/notifications';
import { NotificationType } from '@prisma/client';
import { calculateLateDays } from '../utils/helpers';

export const list = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip, search, sortBy, sortOrder } = getPaginationParams(req.query);

    const where: any = { ...getAgencyFilter(req), deletedAt: null };
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
        { email: { contains: search, mode: 'insensitive' } },
        { cin: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [data, total] = await Promise.all([
      prisma.tenant.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          _count: { select: { contracts: true, payments: true } }
        }
      }),
      prisma.tenant.count({ where })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null },
      include: {
        contracts: {
          where: { deletedAt: null },
          include: {
            property: { select: { id: true, name: true } },
            unit: { select: { id: true, name: true } }
          },
          orderBy: { createdAt: 'desc' }
        },
        payments: {
          where: { deletedAt: null },
          orderBy: { paymentDate: 'desc' },
          take: 20,
          include: { contract: { select: { reference: true } } }
        }
      }
    });
    if (!tenant) throw new AppError('Tenant not found', 404);
    res.json({ success: true, data: tenant });
  } catch (err) { next(err); }
};

export const create = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = req.body;
    const tenant = await prisma.tenant.create({
      data: { ...data, agencyId: req.agencyId }
    });

    const io = (req.app as any).get('io');
    await createNotification({
      agencyId: req.agencyId,
      type: NotificationType.NEW_TENANT,
      title: 'Nouveau locataire',
      message: `${tenant.firstName} ${tenant.lastName} a été ajouté(e) comme locataire`,
      data: { tenantId: tenant.id },
      io
    });

    res.status(201).json({ success: true, data: tenant });
  } catch (err) { next(err); }
};

export const update = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.tenant.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!existing) throw new AppError('Tenant not found', 404);

    const tenant = await prisma.tenant.update({
      where: { id: req.params.id },
      data: req.body
    });
    res.json({ success: true, data: tenant });
  } catch (err) { next(err); }
};

export const remove = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.tenant.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!existing) throw new AppError('Tenant not found', 404);

    const activeContracts = await prisma.contract.count({
      where: { tenantId: existing.id, status: 'ACTIVE', deletedAt: null }
    });
    if (activeContracts > 0) throw new AppError('Cannot delete tenant with active contracts', 400);

    await prisma.tenant.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date() }
    });
    res.json({ success: true, message: 'Tenant deleted successfully' });
  } catch (err) { next(err); }
};

export const getTenantStats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!tenant) throw new AppError('Tenant not found', 404);

    const [payments, rents, activeContract] = await Promise.all([
      prisma.payment.aggregate({
        where: { tenantId: tenant.id, ...getAgencyFilter(req), deletedAt: null },
        _sum: { amount: true }
      }),
      prisma.rent.findMany({
        where: { contract: { tenantId: tenant.id }, ...getAgencyFilter(req) },
        select: { id: true, amountDue: true, amountPaid: true, dueDate: true, status: true }
      }),
      prisma.contract.findFirst({
        where: { tenantId: tenant.id, status: 'ACTIVE', deletedAt: null },
        select: { totalAmount: true, rentAmount: true, chargesAmount: true }
      })
    ]);

    const totalDue = rents.reduce((sum, r) => sum + r.amountDue, 0);
    const totalPaid = rents.reduce((sum, r) => sum + r.amountPaid, 0);
    const overdueRents = rents.filter(r => r.status === 'OVERDUE' || (r.status === 'PENDING' && new Date(r.dueDate) < new Date()));
    const latePaymentsCount = rents.filter(r => r.status === 'OVERDUE').length;

    res.json({
      success: true,
      data: {
        totalPaid: payments._sum.amount || 0,
        totalRentsDue: totalDue,
        totalRentsPaid: totalPaid,
        balance: totalDue - totalPaid,
        overdueCount: overdueRents.length,
        latePaymentsCount,
        overdueAmount: overdueRents.reduce((sum, r) => sum + (r.amountDue - r.amountPaid), 0),
        activeContract: activeContract || null,
        paymentRate: totalDue > 0 ? Math.round((totalPaid / totalDue) * 100) : 0
      }
    });
  } catch (err) { next(err); }
};

export const getTenantPaymentHistory = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!tenant) throw new AppError('Tenant not found', 404);

    const { page, limit, skip } = getPaginationParams(req.query);

    const where = { tenantId: tenant.id, ...getAgencyFilter(req) };
    const [data, total] = await Promise.all([
      prisma.payment.findMany({
        where: { ...where, deletedAt: null },
        skip,
        take: limit,
        orderBy: { paymentDate: 'desc' },
        include: {
          contract: { select: { id: true, reference: true } },
          rent: { select: { id: true, dueDate: true, amountDue: true } }
        }
      }),
      prisma.payment.count({ where: { ...where, deletedAt: null } })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};
