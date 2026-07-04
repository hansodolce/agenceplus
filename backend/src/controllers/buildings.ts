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
    const { status, ownerId } = req.query;

    const where: any = { ...getAgencyFilter(req), deletedAt: null };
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
      prisma.building.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          owner: { select: { id: true, firstName: true, lastName: true } },
          _count: { select: { floors: true, units: true } }
        }
      }),
      prisma.building.count({ where })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const building = await prisma.building.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null },
      include: {
        owner: { select: { id: true, firstName: true, lastName: true, phone: true } },
        floors: { orderBy: { number: 'asc' } },
        units: {
          where: { deletedAt: null },
          include: { floor: { select: { id: true, name: true, number: true } } },
          orderBy: { name: 'asc' }
        }
      }
    });
    if (!building) throw new AppError('Building not found', 404);
    res.json({ success: true, data: building });
  } catch (err) { next(err); }
};

export const create = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { floors, owner, ...data } = req.body;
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
    const building = await prisma.building.create({
      data: {
        ...data,
        agencyId: req.agencyId,
        slug: data.name?.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        floors: floors?.length ? {
          create: floors.map((f: any, i: number) => ({
            agencyId: req.agencyId,
            name: f.name || `Floor ${i + 1}`,
            number: f.number || i + 1,
            description: f.description
          }))
        } : undefined
      },
      include: { floors: true }
    });
    res.status(201).json({ success: true, data: building });
  } catch (err) { next(err); }
};

export const update = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.building.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!existing) throw new AppError('Building not found', 404);

    const { floors, ...data } = req.body;
    if (data.name) data.slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const building = await prisma.building.update({
      where: { id: req.params.id },
      data,
      include: {
        owner: { select: { id: true, firstName: true, lastName: true } },
        floors: { orderBy: { number: 'asc' } }
      }
    });
    res.json({ success: true, data: building });
  } catch (err) { next(err); }
};

export const remove = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.building.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!existing) throw new AppError('Building not found', 404);

    await prisma.building.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date() }
    });
    res.json({ success: true, message: 'Building deleted successfully' });
  } catch (err) { next(err); }
};

export const getBuildingStats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const building = await prisma.building.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!building) throw new AppError('Building not found', 404);

    const [totalUnits, occupiedUnits, contracts] = await Promise.all([
      prisma.unit.count({ where: { buildingId: building.id, deletedAt: null } }),
      prisma.unit.count({
        where: { buildingId: building.id, status: 'occupied', deletedAt: null }
      }),
      prisma.contract.findMany({
        where: {
          unit: { buildingId: building.id },
          ...getAgencyFilter(req),
          status: 'ACTIVE',
          deletedAt: null
        },
        select: { totalAmount: true }
      })
    ]);

    const totalRevenue = contracts.reduce((sum, c) => sum + c.totalAmount, 0);
    const occupancyRate = totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 100) : 0;

    res.json({
      success: true,
      data: {
        totalUnits,
        occupiedUnits,
        availableUnits: totalUnits - occupiedUnits,
        occupancyRate,
        totalRevenue,
        activeContracts: contracts.length
      }
    });
  } catch (err) { next(err); }
};

export const createFloor = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const building = await prisma.building.findFirst({
      where: { id: req.params.buildingId, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!building) throw new AppError('Building not found', 404);

    const { name, number, description } = req.body;
    const existing = await prisma.floor.findFirst({
      where: { buildingId: building.id, number }
    });
    if (existing) throw new AppError('Floor with this number already exists', 409);

    const floor = await prisma.floor.create({
      data: { agencyId: req.agencyId, buildingId: building.id, name, number, description }
    });

    await prisma.building.update({
      where: { id: building.id },
      data: { totalFloors: { increment: 1 } }
    });

    res.status(201).json({ success: true, data: floor });
  } catch (err) { next(err); }
};

export const updateFloor = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const floor = await prisma.floor.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req) }
    });
    if (!floor) throw new AppError('Floor not found', 404);

    const { name, number, description } = req.body;
    if (number && number !== floor.number) {
      const duplicate = await prisma.floor.findFirst({
        where: { buildingId: floor.buildingId, number, id: { not: floor.id } }
      });
      if (duplicate) throw new AppError('Floor with this number already exists', 409);
    }

    const updated = await prisma.floor.update({
      where: { id: req.params.id },
      data: { name, number, description }
    });
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

export const deleteFloor = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const floor = await prisma.floor.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req) },
      include: { _count: { select: { units: true } } }
    });
    if (!floor) throw new AppError('Floor not found', 404);
    if (floor._count.units > 0) throw new AppError('Cannot delete floor with existing units', 400);

    await prisma.floor.delete({ where: { id: req.params.id } });
    await prisma.building.update({
      where: { id: floor.buildingId },
      data: { totalFloors: { decrement: 1 } }
    });
    res.json({ success: true, message: 'Floor deleted successfully' });
  } catch (err) { next(err); }
};

export const createUnit = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const building = await prisma.building.findFirst({
      where: { id: req.params.buildingId, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!building) throw new AppError('Building not found', 404);

    const { name, type, size, floorId, rentAmount, chargesAmount, bedrooms, livingRooms, bathrooms, hasBalcony, hasParking, description, status } = req.body;

    if (floorId) {
      const floor = await prisma.floor.findFirst({
        where: { id: floorId, buildingId: building.id }
      });
      if (!floor) throw new AppError('Floor not found in this building', 404);
    }

    const unit = await prisma.unit.create({
      data: {
        name,
        type,
        size,
        floorId: floorId || null,
        rentAmount: rentAmount || 0,
        chargesAmount: chargesAmount || 0,
        bedrooms,
        livingRooms,
        bathrooms,
        hasBalcony,
        hasParking,
        description,
        status: status || 'available',
        agencyId: req.agencyId as string,
        buildingId: building.id,
        totalRent: (rentAmount || 0) + (chargesAmount || 0)
      },
      include: { floor: { select: { id: true, name: true, number: true } } }
    });

    await prisma.building.update({
      where: { id: building.id },
      data: { totalUnits: { increment: 1 } }
    });

    if (floorId) {
      await prisma.floor.update({
        where: { id: floorId },
        data: { totalUnits: { increment: 1 } }
      });
    }

    res.status(201).json({ success: true, data: unit });
  } catch (err) { next(err); }
};

export const updateUnit = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const unit = await prisma.unit.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!unit) throw new AppError('Unit not found', 404);

    const { name, type, size, floorId, rentAmount: bodyRent, chargesAmount: bodyCharges, bedrooms, livingRooms, bathrooms, hasBalcony, hasParking, description, status, isActive } = req.body;
    const rentAmount = bodyRent ?? unit.rentAmount;
    const chargesAmount = bodyCharges ?? unit.chargesAmount;

    const updated = await prisma.unit.update({
      where: { id: req.params.id },
      data: {
        name, type, size, floorId, rentAmount, chargesAmount, bedrooms, livingRooms, bathrooms, hasBalcony, hasParking, description, status, isActive,
        totalRent: (rentAmount || 0) + (chargesAmount || 0)
      },
      include: { floor: { select: { id: true, name: true, number: true } } }
    });
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

export const deleteUnit = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const unit = await prisma.unit.findFirst({
      where: { id: req.params.id, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!unit) throw new AppError('Unit not found', 404);

    const activeContract = await prisma.contract.findFirst({
      where: { unitId: unit.id, status: 'ACTIVE', deletedAt: null }
    });
    if (activeContract) throw new AppError('Cannot delete unit with active contract', 400);

    await prisma.unit.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date() }
    });

    await prisma.building.update({
      where: { id: unit.buildingId },
      data: { totalUnits: { decrement: 1 } }
    });

    if (unit.floorId) {
      await prisma.floor.update({
        where: { id: unit.floorId },
        data: { totalUnits: { decrement: 1 } }
      });
    }

    res.json({ success: true, message: 'Unit deleted successfully' });
  } catch (err) { next(err); }
};

export const getUnits = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip } = getPaginationParams(req.query);
    const { status, type, floorId, buildingId } = req.query;

    const where: any = { ...getAgencyFilter(req), deletedAt: null };
    if (buildingId) where.buildingId = buildingId;
    if (status) where.status = status;
    if (type) where.type = type;
    if (floorId) where.floorId = floorId;

    const [data, total] = await Promise.all([
      prisma.unit.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
        include: {
          building: { select: { id: true, name: true } },
          floor: { select: { id: true, name: true, number: true } }
        }
      }),
      prisma.unit.count({ where })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};
