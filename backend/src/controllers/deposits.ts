import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getPaginationParams, paginatedResponse } from '../utils/pagination';
import { getAgencyFilter } from '../middlewares/auth';

export const list = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip, search } = getPaginationParams(req.query);

    const where: any = { 
      ...getAgencyFilter(req), 
      deletedAt: null,
      depositAmount: { gt: 0 }
    };

    if (search) {
      where.OR = [
        { reference: { contains: search, mode: 'insensitive' } },
        { tenant: { firstName: { contains: search, mode: 'insensitive' } } },
        { tenant: { lastName: { contains: search, mode: 'insensitive' } } }
      ];
    }

    const [data, total] = await Promise.all([
      prisma.contract.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          tenant: { select: { id: true, firstName: true, lastName: true } },
          unit: { select: { name: true } },
          property: { select: { name: true } }
        }
      }),
      prisma.contract.count({ where })
    ]);

    // Map to a friendlier format for deposits
    const mappedData = data.map(c => ({
      id: c.id,
      reference: c.reference,
      tenant: c.tenant,
      propertyOrUnit: c.property?.name || c.unit?.name || 'N/A',
      depositAmount: c.depositAmount,
      depositRefundAmount: (c as any).depositRefundAmount,
      depositDeductions: (c as any).depositDeductions,
      depositStatus: (c as any).depositStatus,
      status: c.status
    }));

    res.json({ success: true, ...paginatedResponse(mappedData, total, page, limit) });
  } catch (err) { next(err); }
};

export const refund = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { refundAmount, deductions } = req.body;

    const contract: any = await prisma.contract.findFirst({
      where: { id: id as string, ...getAgencyFilter(req), deletedAt: null } as any
    });

    if (!contract) throw new AppError('Contract not found', 404);
    if (contract.depositStatus === 'REFUNDED') throw new AppError('Deposit already fully refunded', 400);

    const newRefundAmount = (contract.depositRefundAmount || 0) + (refundAmount || 0);
    const newDeductions = (contract.depositDeductions || 0) + (deductions || 0);

    let newStatus = 'PARTIALLY_REFUNDED';
    if (newRefundAmount + newDeductions >= contract.depositAmount) {
      newStatus = 'REFUNDED';
    }

    const updated = await prisma.contract.update({
      where: { id: id as string },
      data: {
        depositRefundAmount: newRefundAmount,
        depositDeductions: newDeductions,
        depositStatus: newStatus
      } as any
    });

    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};
