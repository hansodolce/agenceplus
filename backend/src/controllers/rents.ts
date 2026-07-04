import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { getPaginationParams, paginatedResponse } from '../utils/pagination';
import { getAgencyFilter } from '../middlewares/auth';
import { AppError } from '../middlewares/errorHandler';

export const list = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip, search, sortBy, sortOrder } = getPaginationParams(req.query);
    const { status, contractId, month, year } = req.query;

    const where: any = { ...getAgencyFilter(req) };

    if (status) {
      where.status = status;
    }

    if (contractId) {
      where.contractId = contractId;
    }

    if (month && year) {
      const startDate = new Date(Number(year), Number(month) - 1, 1);
      const endDate = new Date(Number(year), Number(month), 0, 23, 59, 59);
      where.dueDate = {
        gte: startDate,
        lte: endDate,
      };
    }

    if (search) {
      where.OR = [
        { contract: { reference: { contains: search, mode: 'insensitive' } } },
        { contract: { tenant: { firstName: { contains: search, mode: 'insensitive' } } } },
        { contract: { tenant: { lastName: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    const [data, total] = await Promise.all([
      prisma.rent.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy || 'dueDate']: sortOrder || 'desc' },
        include: {
          contract: {
            select: {
              id: true,
              reference: true,
              tenant: { select: { id: true, firstName: true, lastName: true, phone: true } },
              property: { select: { id: true, name: true } },
              unit: { select: { id: true, name: true, building: { select: { id: true, name: true } } } },
            }
          },
        }
      }),
      prisma.rent.count({ where })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) {
    next(err);
  }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const rent = await prisma.rent.findFirst({
      where: { id: req.params.id as string, ...getAgencyFilter(req) },
      include: {
        contract: {
          select: {
            id: true,
            reference: true,
            tenant: { select: { id: true, firstName: true, lastName: true, phone: true } },
            property: { select: { id: true, name: true } },
            unit: { select: { id: true, name: true, building: { select: { id: true, name: true } } } },
          }
        },
        payments: true
      }
    });

    if (!rent) throw new AppError('Rent not found', 404);

    res.json({ success: true, data: rent });
  } catch (err) {
    next(err);
  }
};
