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
    const { type, status, ownerId } = req.query;

    const where: any = { ...getAgencyFilter(req), deletedAt: null };
    if (type) where.type = type;
    if (status) where.status = status;
    if (ownerId) where.ownerId = ownerId as string;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { address: { contains: search, mode: 'insensitive' } },
        { city: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [data, total] = await Promise.all([
      prisma.property.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          owner: { select: { id: true, firstName: true, lastName: true, phone: true } },
          _count: { select: { contracts: true } }
        }
      }),
      prisma.property.count({ where })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const property = await prisma.property.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null },
      include: {
        owner: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } },
        contracts: {
          where: { deletedAt: null },
          include: { tenant: { select: { id: true, firstName: true, lastName: true } } },
          orderBy: { createdAt: 'desc' }
        },
        documents: {
          where: { deletedAt: null },
          select: { id: true, name: true, type: true, url: true, createdAt: true }
        }
      }
    });
    if (!property) throw new AppError('Property not found', 404);
    res.json({ success: true, data: property });
  } catch (err) { next(err); }
};

export const create = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { owner, ...data } = req.body;
    if (owner) {
      const created = await prisma.owner.create({ data: { ...owner, agencyId: req.agencyId } });
      data.ownerId = created.id;
      const io = (req.app as any).get('io');
      createNotification({
        agencyId: req.agencyId,
        type: NotificationType.NEW_OWNER,
        title: 'Nouveau propriétaire',
        message: `${owner.firstName} ${owner.lastName} a été ajouté(e) comme propriétaire`,
        data: { ownerId: created.id },
        io
      });
    }
    const property = await prisma.property.create({
      data: {
        ...data,
        agencyId: req.agencyId,
        slug: data.name?.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        totalRent: (data.rentAmount || 0) + (data.chargesAmount || 0)
      },
      include: { owner: { select: { id: true, firstName: true, lastName: true } } }
    });
    res.status(201).json({ success: true, data: property });
  } catch (err) { next(err); }
};

export const update = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.property.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!existing) throw new AppError('Property not found', 404);

    const data = req.body;
    const rentAmount = data.rentAmount ?? existing.rentAmount;
    const chargesAmount = data.chargesAmount ?? existing.chargesAmount;

    if (data.name) data.slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const property = await prisma.property.update({
      where: { id: req.params.id },
      data: {
        ...data,
        totalRent: (rentAmount || 0) + (chargesAmount || 0)
      },
      include: { owner: { select: { id: true, firstName: true, lastName: true } } }
    });
    res.json({ success: true, data: property });
  } catch (err) { next(err); }
};

export const remove = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.property.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!existing) throw new AppError('Property not found', 404);

    const activeContract = await prisma.contract.findFirst({
      where: { propertyId: existing.id, status: 'ACTIVE', deletedAt: null }
    });
    if (activeContract) throw new AppError('Cannot delete property with active contracts', 400);

    await prisma.property.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date() }
    });
    res.json({ success: true, message: 'Property deleted successfully' });
  } catch (err) { next(err); }
};

export const getPropertyStats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const property = await prisma.property.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!property) throw new AppError('Property not found', 404);

    const [activeContract, totalPayments, totalRents] = await Promise.all([
      prisma.contract.findFirst({
        where: { propertyId: property.id, status: 'ACTIVE', deletedAt: null },
        include: { tenant: { select: { id: true, firstName: true, lastName: true } } }
      }),
      prisma.payment.aggregate({
        where: { contract: { propertyId: property.id }, ...getAgencyFilter(req), deletedAt: null },
        _sum: { amount: true }
      }),
      prisma.rent.aggregate({
        where: { contract: { propertyId: property.id }, ...getAgencyFilter(req) },
        _sum: { amountDue: true, amountPaid: true }
      })
    ]);

    res.json({
      success: true,
      data: {
        totalRevenue: totalPayments._sum.amount || 0,
        totalRentsDue: totalRents._sum.amountDue || 0,
        totalRentsPaid: totalRents._sum.amountPaid || 0,
        collectionRate: totalRents._sum.amountDue ? Math.round(((totalRents._sum.amountPaid || 0) / totalRents._sum.amountDue) * 100) : 0,
        currentTenant: activeContract?.tenant || null,
        status: property.status
      }
    });
  } catch (err) { next(err); }
};
