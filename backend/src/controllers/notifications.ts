import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getPaginationParams, paginatedResponse } from '../utils/pagination';
import { getAgencyFilter } from '../middlewares/auth';

export const list = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip } = getPaginationParams(req.query);
    const { unreadOnly } = req.query;

    const where: any = { ...getAgencyFilter(req) };
    if (req.user?.role !== 'SUPER_ADMIN') {
      where.OR = [
        { userId: req.user!.userId },
        { userId: null }
      ];
    }
    if (unreadOnly === 'true') where.isRead = false;

    const [data, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({
        where: { ...where, isRead: false }
      })
    ]);

    res.json({
      success: true,
      ...paginatedResponse(data, total, page, limit),
      unreadCount
    });
  } catch (err) { next(err); }
};

export const markAsRead = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const where: any = { id: req.params.id, ...getAgencyFilter(req) };
    if (req.user?.role !== 'SUPER_ADMIN') {
      where.OR = [
        { userId: req.user!.userId },
        { userId: null }
      ];
    }

    const notification = await prisma.notification.findFirst({ where });
    if (!notification) throw new AppError('Notification not found', 404);

    await prisma.notification.update({
      where: { id: req.params.id },
      data: { isRead: true, readAt: new Date() }
    });

    res.json({ success: true, message: 'Notification marked as read' });
  } catch (err) { next(err); }
};

export const markAllAsRead = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const where: any = { ...getAgencyFilter(req), isRead: false };
    if (req.user?.role !== 'SUPER_ADMIN') {
      where.OR = [
        { userId: req.user!.userId },
        { userId: null }
      ];
    }

    await prisma.notification.updateMany({
      where,
      data: { isRead: true, readAt: new Date() }
    });

    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (err) { next(err); }
};

export const create = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { userId, type, title, message, data: notifData } = req.body;

    const notification = await prisma.notification.create({
      data: {
        agencyId: req.agencyId,
        userId: userId || null,
        type,
        title,
        message: message || null,
        data: notifData || {}
      }
    });

    const io = (req.app as any).get('io');
    if (io) {
      if (userId) {
        io.to(`user:${userId}`).emit('notification', notification);
      } else {
        io.to(`agency:${req.agencyId}`).emit('notification', notification);
      }
    }

    res.status(201).json({ success: true, data: notification });
  } catch (err) { next(err); }
};
