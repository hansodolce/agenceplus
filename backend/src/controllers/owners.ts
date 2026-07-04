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
      prisma.owner.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          _count: { select: { buildings: true, properties: true, contracts: true } }
        }
      }),
      prisma.owner.count({ where })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const owner = await prisma.owner.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null },
      include: {
        buildings: {
          where: { deletedAt: null },
          include: { _count: { select: { units: true } } }
        },
        properties: {
          where: { deletedAt: null },
          include: { _count: { select: { contracts: true } } }
        },
        contracts: {
          where: { deletedAt: null },
          include: { tenant: { select: { id: true, firstName: true, lastName: true } } },
          orderBy: { createdAt: 'desc' },
          take: 20
        },
        settlements: {
          where: { ...getAgencyFilter(req) },
          orderBy: { periodStart: 'desc' },
          take: 12
        }
      }
    });
    if (!owner) throw new AppError('Owner not found', 404);
    res.json({ success: true, data: owner });
  } catch (err) { next(err); }
};

export const create = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = req.body;
    const owner = await prisma.owner.create({
      data: { ...data, agencyId: req.agencyId }
    });

    const io = (req.app as any).get('io');
    await createNotification({
      agencyId: req.agencyId,
      type: NotificationType.NEW_OWNER,
      title: 'Nouveau propriétaire',
      message: `${owner.firstName} ${owner.lastName} a été ajouté(e) comme propriétaire`,
      data: { ownerId: owner.id },
      io
    });

    res.status(201).json({ success: true, data: owner });
  } catch (err) { next(err); }
};

export const update = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.owner.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!existing) throw new AppError('Owner not found', 404);

    const owner = await prisma.owner.update({
      where: { id: req.params.id },
      data: req.body
    });
    res.json({ success: true, data: owner });
  } catch (err) { next(err); }
};

export const remove = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.owner.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!existing) throw new AppError('Owner not found', 404);

    const activeContracts = await prisma.contract.count({
      where: { ownerId: existing.id, status: 'ACTIVE', deletedAt: null }
    });
    if (activeContracts > 0) throw new AppError('Cannot delete owner with active contracts', 400);

    await prisma.owner.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date() }
    });
    res.json({ success: true, message: 'Owner deleted successfully' });
  } catch (err) { next(err); }
};

export const getOwnerStats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const owner = await prisma.owner.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!owner) throw new AppError('Owner not found', 404);

    const startDate = req.query.startDate ? new Date(req.query.startDate as string) : undefined;
    const endDate = req.query.endDate ? new Date(req.query.endDate as string) : undefined;

    const paymentDateFilter: any = {};
    if (startDate) paymentDateFilter.gte = startDate;
    if (endDate) paymentDateFilter.lte = endDate;

    const settlementDateFilter: any = {};
    if (startDate) settlementDateFilter.gte = startDate;
    if (endDate) settlementDateFilter.lte = endDate;

    const [properties, buildings, contracts, payments, settlements] = await Promise.all([
      prisma.property.count({ where: { ownerId: owner.id, deletedAt: null } }),
      prisma.building.count({ where: { ownerId: owner.id, deletedAt: null } }),
      prisma.contract.findMany({
        where: { ownerId: owner.id, ...getAgencyFilter(req), deletedAt: null },
        select: { totalAmount: true, status: true }
      }),
      prisma.payment.aggregate({
        where: {
          contract: { ownerId: owner.id },
          ...getAgencyFilter(req),
          deletedAt: null,
          ...(startDate || endDate ? { paymentDate: paymentDateFilter } : {})
        },
        _sum: { amount: true }
      }),
      prisma.ownerSettlement.aggregate({
        where: {
          ownerId: owner.id,
          ...getAgencyFilter(req),
          ...(startDate || endDate ? { periodEnd: settlementDateFilter } : {})
        },
        _sum: { netAmount: true, totalRents: true, totalCommissions: true }
      })
    ]);

    const activeContracts = contracts.filter(c => c.status === 'ACTIVE');
    const totalContractValue = contracts.reduce((sum, c) => sum + c.totalAmount, 0);
    const activeContractValue = activeContracts.reduce((sum, c) => sum + c.totalAmount, 0);

    res.json({
      success: true,
      data: {
        totalProperties: properties,
        totalBuildings: buildings,
        totalContracts: contracts.length,
        activeContracts: activeContracts.length,
        totalContractValue,
        activeContractValue,
        totalPaymentsReceived: payments._sum.amount || 0,
        totalSettledRents: settlements._sum.totalRents || 0,
        totalSettledCommission: settlements._sum.totalCommissions || 0,
        totalNetSettled: settlements._sum.netAmount || 0
      }
    });
  } catch (err) { next(err); }
};
