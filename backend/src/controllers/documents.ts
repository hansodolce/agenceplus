import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getPaginationParams, paginatedResponse } from '../utils/pagination';
import { getAgencyFilter } from '../middlewares/auth';

export const list = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip, search, sortBy, sortOrder } = getPaginationParams(req.query);
    const { folder, type, buildingId, propertyId, contractId, ownerId, tenantId } = req.query;

    const where: any = { ...getAgencyFilter(req), deletedAt: null };
    if (folder) where.folder = folder;
    if (type) where.type = type;
    if (buildingId) where.buildingId = buildingId;
    if (propertyId) where.propertyId = propertyId;
    if (contractId) where.contractId = contractId;
    if (ownerId) where.ownerId = ownerId;
    if (tenantId) where.tenantId = tenantId;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [data, total] = await Promise.all([
      prisma.document.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder }
      }),
      prisma.document.count({ where })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const document = await prisma.document.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!document) throw new AppError('Document not found', 404);
    res.json({ success: true, data: document });
  } catch (err) { next(err); }
};

export const create = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = req.body;

    if (data.buildingId) {
      const building = await prisma.building.findFirst({
        where: { id: data.buildingId, ...getAgencyFilter(req) }
      });
      if (!building) throw new AppError('Building not found', 404);
    }
    if (data.propertyId) {
      const property = await prisma.property.findFirst({
        where: { id: data.propertyId, ...getAgencyFilter(req) }
      });
      if (!property) throw new AppError('Property not found', 404);
    }

    const document = await prisma.document.create({
      data: {
        agencyId: req.agencyId,
        buildingId: data.buildingId || null,
        propertyId: data.propertyId || null,
        contractId: data.contractId || null,
        ownerId: data.ownerId || null,
        tenantId: data.tenantId || null,
        folder: data.folder || 'general',
        name: data.name,
        type: data.type || 'other',
        url: data.url,
        size: data.size ? parseInt(data.size) : null,
        mimeType: data.mimeType || null,
        notes: data.notes || null
      }
    });

    const io = (req.app as any).get('io');
    if (io) {
      io.to(`agency:${req.agencyId}`).emit('document:uploaded', {
        id: document.id,
        name: document.name,
        folder: document.folder
      });
    }

    res.status(201).json({ success: true, data: document });
  } catch (err) { next(err); }
};

export const remove = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.document.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!existing) throw new AppError('Document not found', 404);

    await prisma.document.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date() }
    });
    res.json({ success: true, message: 'Document deleted successfully' });
  } catch (err) { next(err); }
};
