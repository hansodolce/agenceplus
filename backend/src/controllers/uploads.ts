import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types';
import { prisma } from '../index';
import { AppError } from '../middlewares/errorHandler';
import { getAgencyFilter } from '../middlewares/auth';
import { deleteFile as removeFile } from '../services/upload.service';
import path from 'path';
import fs from 'fs';

const UPLOAD_DIR = path.resolve('./uploads');

export const uploadFile = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.file) throw new AppError('No file provided', 400);

    const { entityType, entityId, folder } = req.body;
    const file = req.file;

    const document = await prisma.document.create({
      data: {
        agencyId: req.agencyId!,
        name: file.originalname,
        url: `/uploads/${path.relative(UPLOAD_DIR, file.path).replace(/\\/g, '/')}`,
        size: file.size,
        mimeType: file.mimetype,
        folder: folder || 'general',
        type: entityType || 'other',
        ...(entityType === 'building' && entityId ? { buildingId: entityId } : {}),
        ...(entityType === 'property' && entityId ? { propertyId: entityId } : {}),
        ...(entityType === 'contract' && entityId ? { contractId: entityId } : {}),
        ...(entityType === 'owner' && entityId ? { ownerId: entityId } : {}),
        ...(entityType === 'tenant' && entityId ? { tenantId: entityId } : {}),
      },
    });

    res.status(201).json({ success: true, data: document });
  } catch (err) { next(err); }
};

export const uploadImages = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) throw new AppError('No files provided', 400);

    const { entityType, entityId } = req.body;

    const documents = await Promise.all(
      files.map((file) =>
        prisma.document.create({
          data: {
            agencyId: req.agencyId!,
            name: file.originalname,
            url: `/uploads/${path.relative(UPLOAD_DIR, file.path).replace(/\\/g, '/')}`,
            size: file.size,
            mimeType: file.mimetype,
            folder: 'images',
            ...(entityType === 'building' && entityId ? { buildingId: entityId } : {}),
            ...(entityType === 'property' && entityId ? { propertyId: entityId } : {}),
          },
        })
      )
    );

    const urls = documents.map((d) => d.url);

    if (entityType === 'property' && entityId) {
      await prisma.property.update({
        where: { id: entityId },
        data: { images: urls },
      });
    } else if (entityType === 'building' && entityId) {
      await prisma.building.update({
        where: { id: entityId },
        data: { images: urls },
      });
    }

    res.status(201).json({ success: true, data: documents, urls });
  } catch (err) { next(err); }
};

export const deleteFileController = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const document = await prisma.document.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null },
    });
    if (!document) throw new AppError('Document not found', 404);

    const filename = path.basename(document.url);
    await removeFile(filename);

    await prisma.document.update({
      where: { id: document.id },
      data: { deletedAt: new Date() },
    });

    res.json({ success: true, message: 'File deleted successfully' });
  } catch (err) { next(err); }
};

export const getFile = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const filename = req.params.filename as string;
    if (!/^[a-f0-9-]+(\.[a-zA-Z0-9]+)?$/.test(filename)) {
      throw new AppError('Invalid filename', 400);
    }

    const walk = (dir: string): string | null => {
      if (!fs.existsSync(dir)) return null;
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          const found = walk(fullPath);
          if (found) return found;
        } else if (entry.name === filename) {
          return fullPath;
        }
      }
      return null;
    };

    const filePath = walk(UPLOAD_DIR);
    if (!filePath || !fs.existsSync(filePath)) throw new AppError('File not found', 404);

    res.sendFile(filePath);
  } catch (err) { next(err); }
};

export const listFiles = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { entityType, entityId } = req.query;

    const where: any = { ...getAgencyFilter(req), deletedAt: null };
    if (entityType === 'building' && entityId) where.buildingId = entityId;
    else if (entityType === 'property' && entityId) where.propertyId = entityId;
    else if (entityType === 'contract' && entityId) where.contractId = entityId;
    else if (entityType === 'owner' && entityId) where.ownerId = entityId;
    else if (entityType === 'tenant' && entityId) where.tenantId = entityId;

    const files = await prisma.document.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: files });
  } catch (err) { next(err); }
};
