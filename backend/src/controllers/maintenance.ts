import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getPaginationParams, paginatedResponse } from '../utils/pagination';
import { getAgencyFilter } from '../middlewares/auth';
import { MaintenanceStatus } from '../types';
import { createNotification } from '../services/notifications';
import { NotificationType } from '@prisma/client';

const STATUS_FLOW: Record<string, string[]> = {
  [MaintenanceStatus.OPEN]: [MaintenanceStatus.ASSIGNED],
  [MaintenanceStatus.ASSIGNED]: [MaintenanceStatus.IN_PROGRESS],
  [MaintenanceStatus.IN_PROGRESS]: [MaintenanceStatus.RESOLVED],
  [MaintenanceStatus.RESOLVED]: [MaintenanceStatus.CLOSED],
  [MaintenanceStatus.CLOSED]: []
};

export const list = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip, search, sortBy, sortOrder } = getPaginationParams(req.query);
    const { status, priority, category, providerId } = req.query;

    const where: any = { ...getAgencyFilter(req), deletedAt: null };
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (category) where.category = category;
    if (providerId) where.providerId = providerId;
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [data, total] = await Promise.all([
      prisma.maintenanceRequest.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          provider: { select: { id: true, name: true, type: true } }
        }
      }),
      prisma.maintenanceRequest.count({ where })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const request = await prisma.maintenanceRequest.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null },
      include: {
        provider: true
      }
    });
    if (!request) throw new AppError('Maintenance request not found', 404);
    res.json({ success: true, data: request });
  } catch (err) { next(err); }
};

export const create = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { buildingId, ...data } = req.body;
    const request = await prisma.maintenanceRequest.create({
      data: {
        ...data,
        agencyId: req.agencyId,
        status: MaintenanceStatus.OPEN
      },
      include: { provider: { select: { id: true, name: true } } }
    });

    const io = (req.app as any).get('io');
    if (io) {
      io.to(`agency:${req.agencyId}`).emit('maintenance:created', {
        id: request.id,
        title: request.title,
        priority: request.priority
      });
    }

    res.status(201).json({ success: true, data: request });
  } catch (err) { next(err); }
};

export const updateStatus = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const request = await prisma.maintenanceRequest.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!request) throw new AppError('Maintenance request not found', 404);

    const { status } = req.body;
    const allowedTransitions = STATUS_FLOW[request.status];
    if (!allowedTransitions || !allowedTransitions.includes(status)) {
      throw new AppError(`Cannot transition from ${request.status} to ${status}`, 400);
    }

    const updateData: any = { status };
    if (status === MaintenanceStatus.ASSIGNED) updateData.assignedAt = new Date();
    if (status === MaintenanceStatus.RESOLVED) updateData.resolvedAt = new Date();

    const updated = await prisma.maintenanceRequest.update({
      where: { id: req.params.id },
      data: updateData,
      include: { provider: { select: { id: true, name: true } } }
    });

    const io = (req.app as any).get('io');
    if (io) {
      io.to(`agency:${req.agencyId}`).emit('maintenance:statusChanged', {
        id: updated.id,
        status: updated.status,
        title: updated.title
      });
    }

    if (status === MaintenanceStatus.RESOLVED) {
      const existingNotif = await prisma.notification.findFirst({
        where: { agencyId: req.agencyId, type: NotificationType.MAINTENANCE_RESOLVED, isRead: false, data: { equals: { maintenanceId: updated.id } } }
      });
      if (!existingNotif) {
        await createNotification({
          agencyId: req.agencyId,
          type: NotificationType.MAINTENANCE_RESOLVED,
          title: 'Maintenance résolue',
          message: `La demande "${updated.title}" a été résolue`,
          data: { maintenanceId: updated.id },
          io
        });
      }
    }

    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

export const assign = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const request = await prisma.maintenanceRequest.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!request) throw new AppError('Maintenance request not found', 404);
    if (request.status !== MaintenanceStatus.OPEN && request.status !== MaintenanceStatus.ASSIGNED) {
      throw new AppError('Can only assign open or already assigned requests', 400);
    }

    const { providerId } = req.body;
    const provider = await prisma.maintenanceProvider.findFirst({
      where: { id: providerId, ...getAgencyFilter(req) }
    });
    if (!provider) throw new AppError('Provider not found', 404);

    const updated = await prisma.maintenanceRequest.update({
      where: { id: req.params.id },
      data: {
        providerId,
        status: MaintenanceStatus.ASSIGNED,
        assignedAt: new Date()
      },
      include: { provider: { select: { id: true, name: true, type: true } } }
    });

    const existingNotif = await prisma.notification.findFirst({
      where: { agencyId: req.agencyId, type: NotificationType.MAINTENANCE_ASSIGNED, isRead: false, data: { equals: { maintenanceId: updated.id } } }
    });
    if (!existingNotif) {
      const io = (req.app as any).get('io');
      await createNotification({
        agencyId: req.agencyId,
        type: NotificationType.MAINTENANCE_ASSIGNED,
        title: 'Nouvelle demande de maintenance',
        message: `Demande de maintenance assignée à ${updated.provider?.name || 'un prestataire'}`,
        data: { maintenanceId: updated.id },
        io
      });
    }

    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

export const getMaintenanceStats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { startDate, endDate } = req.query;

    const dateFilter: any = { ...getAgencyFilter(req), deletedAt: null };
    if (startDate || endDate) {
      dateFilter.createdAt = {};
      if (startDate) dateFilter.createdAt.gte = new Date(startDate as string);
      if (endDate) dateFilter.createdAt.lte = new Date(endDate as string);
    }

    const [byStatus, byPriority, byCategory, costs, avgResolution] = await Promise.all([
      prisma.maintenanceRequest.groupBy({
        by: ['status'],
        where: dateFilter,
        _count: true
      }),
      prisma.maintenanceRequest.groupBy({
        by: ['priority'],
        where: dateFilter,
        _count: true
      }),
      prisma.maintenanceRequest.groupBy({
        by: ['category'],
        where: dateFilter,
        _count: true,
        _sum: { cost: true }
      }),
      prisma.maintenanceRequest.aggregate({
        where: { ...dateFilter, status: { in: [MaintenanceStatus.RESOLVED, MaintenanceStatus.CLOSED] } },
        _sum: { cost: true }
      }),
      prisma.maintenanceRequest.aggregate({
        where: { ...dateFilter, status: MaintenanceStatus.RESOLVED },
        _avg: { cost: true }
      })
    ]);

    res.json({
      success: true,
      data: {
        byStatus: byStatus.map(s => ({ status: s.status, count: s._count })),
        byPriority: byPriority.map(p => ({ priority: p.priority, count: p._count })),
        byCategory: byCategory.map(c => ({ category: c.category, count: c._count, totalCost: c._sum.cost || 0 })),
        totalCosts: costs._sum.cost || 0,
        averageResolutionCost: avgResolution._avg.cost || 0,
        totalRequests: byStatus.reduce((sum, s) => sum + s._count, 0)
      }
    });
  } catch (err) { next(err); }
};
