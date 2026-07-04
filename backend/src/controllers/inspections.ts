import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getPaginationParams, paginatedResponse } from '../utils/pagination';
import { getAgencyFilter } from '../middlewares/auth';
import { createNotification } from '../services/notifications';
import { NotificationType } from '@prisma/client';

function enrichInspection(inspection: any, property?: any, unit?: any, contract?: any) {
  return {
    ...inspection,
    property: property ? { id: property.id, name: property.name } : undefined,
    unit: unit ? { id: unit.id, name: unit.name } : undefined,
    contract: contract ? { id: contract.id, reference: contract.reference } : undefined,
  };
}

export const list = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip, search, sortBy, sortOrder } = getPaginationParams(req.query);
    const { type, status, propertyId, unitId } = req.query;

    const where: any = { ...getAgencyFilter(req), deletedAt: null };
    if (type) where.type = type;
    if (status) where.status = status;
    if (propertyId) where.propertyId = propertyId;
    if (unitId) where.unitId = unitId;
    if (search) {
      where.OR = [
        { inspector: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [data, total] = await Promise.all([
      prisma.inspection.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder }
      }),
      prisma.inspection.count({ where })
    ]);

    // Resolve related entities for each inspection
    const propertyIds = data.map((i) => i.propertyId).filter(Boolean) as string[];
    const unitIds = data.map((i) => i.unitId).filter(Boolean) as string[];
    const contractIds = data.map((i) => i.contractId).filter(Boolean) as string[];

    const [properties, units, contracts] = await Promise.all([
      propertyIds.length > 0
        ? prisma.property.findMany({ where: { id: { in: propertyIds } }, select: { id: true, name: true } })
        : Promise.resolve([]),
      unitIds.length > 0
        ? prisma.unit.findMany({ where: { id: { in: unitIds } }, select: { id: true, name: true } })
        : Promise.resolve([]),
      contractIds.length > 0
        ? prisma.contract.findMany({ where: { id: { in: contractIds } }, select: { id: true, reference: true } })
        : Promise.resolve([]),
    ]);

    const propertyMap = new Map(properties.map((p) => [p.id, p]));
    const unitMap = new Map(units.map((u) => [u.id, u]));
    const contractMap = new Map(contracts.map((c) => [c.id, c]));

    const enriched = data.map((item) =>
      enrichInspection(
        item,
        item.propertyId ? propertyMap.get(item.propertyId) : undefined,
        item.unitId ? unitMap.get(item.unitId) : undefined,
        item.contractId ? contractMap.get(item.contractId) : undefined,
      )
    );

    res.json({ success: true, ...paginatedResponse(enriched, total, page, limit) });
  } catch (err) { next(err); }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const inspection = await prisma.inspection.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!inspection) throw new AppError('Inspection not found', 404);

    const [property, unit, contract] = await Promise.all([
      inspection.propertyId
        ? prisma.property.findUnique({ where: { id: inspection.propertyId }, select: { id: true, name: true } })
        : Promise.resolve(undefined),
      inspection.unitId
        ? prisma.unit.findUnique({ where: { id: inspection.unitId }, select: { id: true, name: true } })
        : Promise.resolve(undefined),
      inspection.contractId
        ? prisma.contract.findUnique({ where: { id: inspection.contractId }, select: { id: true, reference: true } })
        : Promise.resolve(undefined),
    ]);

    res.json({ success: true, data: enrichInspection(inspection, property, unit, contract) });
  } catch (err) { next(err); }
};

export const create = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { buildingId, ...data } = req.body;
    const inspection = await prisma.inspection.create({
      data: {
        ...data,
        agencyId: req.agencyId,
        date: new Date(data.date)
      }
    });

    const [property, unit, contract] = await Promise.all([
      inspection.propertyId
        ? prisma.property.findUnique({ where: { id: inspection.propertyId }, select: { id: true, name: true } })
        : Promise.resolve(undefined),
      inspection.unitId
        ? prisma.unit.findUnique({ where: { id: inspection.unitId }, select: { id: true, name: true } })
        : Promise.resolve(undefined),
      inspection.contractId
        ? prisma.contract.findUnique({ where: { id: inspection.contractId }, select: { id: true, reference: true } })
        : Promise.resolve(undefined),
    ]);

    const io = (req.app as any).get('io');
    if (io) {
      io.to(`agency:${req.agencyId}`).emit('inspection:scheduled', {
        id: inspection.id,
        type: inspection.type,
        date: inspection.date
      });
    }

    await createNotification({
      agencyId: req.agencyId,
      type: NotificationType.INSPECTION_SCHEDULED,
      title: 'Inspection programmée',
      message: `Inspection ${inspection.type} prévue le ${new Date(inspection.date).toLocaleDateString('fr-FR')}`,
      data: { inspectionId: inspection.id },
      io
    });

    res.status(201).json({ success: true, data: enrichInspection(inspection, property, unit, contract) });
  } catch (err) { next(err); }
};

export const update = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.inspection.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!existing) throw new AppError('Inspection not found', 404);

    const { buildingId, ...data } = req.body;
    if (data.date) data.date = new Date(data.date);

    const inspection = await prisma.inspection.update({
      where: { id: req.params.id },
      data
    });

    const [property, unit, contract] = await Promise.all([
      inspection.propertyId
        ? prisma.property.findUnique({ where: { id: inspection.propertyId }, select: { id: true, name: true } })
        : Promise.resolve(undefined),
      inspection.unitId
        ? prisma.unit.findUnique({ where: { id: inspection.unitId }, select: { id: true, name: true } })
        : Promise.resolve(undefined),
      inspection.contractId
        ? prisma.contract.findUnique({ where: { id: inspection.contractId }, select: { id: true, reference: true } })
        : Promise.resolve(undefined),
    ]);

    res.json({ success: true, data: enrichInspection(inspection, property, unit, contract) });
  } catch (err) { next(err); }
};

export const remove = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.inspection.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!existing) throw new AppError('Inspection not found', 404);

    await prisma.inspection.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date() }
    });
    res.json({ success: true, message: 'Inspection deleted successfully' });
  } catch (err) { next(err); }
};

export const generateDocument = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const inspection = await prisma.inspection.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!inspection) throw new AppError('Inspection not found', 404);

    const documentUrl = `/api/documents/inspections/${inspection.id}/report.pdf`;

    const updated = await prisma.inspection.update({
      where: { id: req.params.id },
      data: { documentUrl }
    });

    const [property, unit, contract] = await Promise.all([
      updated.propertyId
        ? prisma.property.findUnique({ where: { id: updated.propertyId }, select: { id: true, name: true } })
        : Promise.resolve(undefined),
      updated.unitId
        ? prisma.unit.findUnique({ where: { id: updated.unitId }, select: { id: true, name: true } })
        : Promise.resolve(undefined),
      updated.contractId
        ? prisma.contract.findUnique({ where: { id: updated.contractId }, select: { id: true, reference: true } })
        : Promise.resolve(undefined),
    ]);

    res.json({
      success: true,
      data: {
        documentUrl,
        inspection: enrichInspection(updated, property, unit, contract)
      }
    });
  } catch (err) { next(err); }
};
