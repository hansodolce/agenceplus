import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { getPaginationParams, paginatedResponse } from '../utils/pagination';
import { getAgencyFilter } from '../middlewares/auth';

export const list = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip } = getPaginationParams(req.query);
    const { action, entity, userId, startDate, endDate } = req.query;

    const where: any = { ...getAgencyFilter(req) };
    if (action) where.action = action;
    if (entity) where.entity = entity;
    if (userId) where.userId = userId;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }

    const [data, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          agency: { select: { id: true, name: true } },
        },
      }),
      prisma.auditLog.count({ where }),
    ]);

    const enriched = data.map((entry) => ({
      ...entry,
      userName: null as string | null,
    }));

    res.json({ success: true, ...paginatedResponse(enriched, total, page, limit) });
  } catch (err) { next(err); }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const entry = await prisma.auditLog.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req) },
    });
    if (!entry) {
      return res.status(404).json({ success: false, error: 'Activity not found' });
    }
    res.json({ success: true, data: entry });
  } catch (err) { next(err); }
};

export const getUserActivity = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip } = getPaginationParams(req.query);
    const { userId } = req.params;

    const where: any = { ...getAgencyFilter(req), userId };
    const { action, entity, startDate, endDate } = req.query;
    if (action) where.action = action;
    if (entity) where.entity = entity;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }

    const [data, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.auditLog.count({ where }),
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};
