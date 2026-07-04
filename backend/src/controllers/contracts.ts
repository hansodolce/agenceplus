import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getPaginationParams, paginatedResponse } from '../utils/pagination';
import { getAgencyFilter } from '../middlewares/auth';
import { generateContractReference, generateReceiptNumber } from '../utils/helpers';
import { ContractStatus, PaymentStatus } from '../types';
import { createNotification } from '../services/notifications';
import { NotificationType } from '@prisma/client';

export const list = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page, limit, skip, search, sortBy, sortOrder } = getPaginationParams(req.query);
    const { status, propertyId, unitId, tenantId, ownerId } = req.query;

    const where: any = { ...getAgencyFilter(req), deletedAt: null };
    if (status) where.status = status;
    if (propertyId) where.propertyId = propertyId as string;
    if (unitId) where.unitId = unitId as string;
    if (tenantId) where.tenantId = tenantId as string;
    if (ownerId) where.ownerId = ownerId as string;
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
        orderBy: { [sortBy]: sortOrder },
        include: {
          tenant: { select: { id: true, firstName: true, lastName: true, phone: true } },
          property: { select: { id: true, name: true, address: true } },
          unit: { select: { id: true, name: true } },
          owner: { select: { id: true, firstName: true, lastName: true } }
        }
      }),
      prisma.contract.count({ where })
    ]);

    res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
  } catch (err) { next(err); }
};

export const getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const contract = await prisma.contract.findFirst({
      where: { id: req.params.id as string, ...getAgencyFilter(req), deletedAt: null },
      include: {
        tenant: true,
        property: true,
        unit: { include: { building: { select: { id: true, name: true } } } },
        owner: true,
        rents: { orderBy: { dueDate: 'asc' } },
        payments: {
          where: { deletedAt: null },
          orderBy: { paymentDate: 'desc' },
          take: 20
        }
      }
    });
    if (!contract) throw new AppError('Contract not found', 404);
    res.json({ success: true, data: contract });
  } catch (err) { next(err); }
};

export const create = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { buildingId, monthsInAdvance = 0, tenant, ...data } = req.body;
    if (tenant) {
      const created = await prisma.tenant.create({ data: { ...tenant, agencyId: req.agencyId } });
      data.tenantId = created.id;
      const io = (req.app as any).get('io');
      createNotification({
        agencyId: req.agencyId,
        type: NotificationType.NEW_TENANT,
        title: 'Nouveau locataire',
        message: `${tenant.firstName} ${tenant.lastName} a été ajouté(e) comme locataire`,
        data: { tenantId: created.id },
        io
      });
    }
    const agency = await prisma.agency.findUnique({ where: { id: req.agencyId } });
    if (!agency) throw new AppError('Agency not found', 404);

    const year = new Date().getFullYear();
    const lastContract = await prisma.contract.findFirst({
      where: { ...getAgencyFilter(req), reference: { startsWith: `CTR-${agency.slug.toUpperCase()}-${year}` } },
      orderBy: { createdAt: 'desc' }
    });

    let sequence = 1;
    if (lastContract) {
      const parts = lastContract.reference.split('-');
      sequence = parseInt(parts[parts.length - 1]) + 1;
    }
    const reference = generateContractReference(agency.slug, year, sequence);

    const totalAmount = (data.rentAmount || 0) + (data.chargesAmount || 0);

    const contract = await prisma.contract.create({
      data: {
        ...data,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        agencyId: req.agencyId,
        reference,
        totalAmount,
        rents: {
          create: generateRentRecords(data.startDate, data.endDate, totalAmount, req.agencyId as string, Number(monthsInAdvance))
        }
      },
      include: {
        tenant: { select: { id: true, firstName: true, lastName: true } },
        property: { select: { id: true, name: true } },
        unit: { select: { id: true, name: true } },
        rents: { orderBy: { dueDate: 'asc' } }
      }
    });

    if (data.unitId) {
      await prisma.unit.update({
        where: { id: data.unitId },
        data: { status: 'occupied' }
      });
    }
    if (data.propertyId) {
      await prisma.property.update({
        where: { id: data.propertyId },
        data: { status: 'occupied' }
      });
    }

    const advanceRents = contract.rents.filter(r => r.status === 'PAID');
    if (advanceRents.length > 0) {
      const year = new Date().getFullYear();
      const lastPayment = await prisma.payment.findFirst({
        where: { ...getAgencyFilter(req), receiptNumber: { startsWith: `RCP-${agency.slug.toUpperCase()}-${year}` } },
        orderBy: { createdAt: 'desc' }
      });
      let seq = 1;
      if (lastPayment?.receiptNumber) {
        const parts = lastPayment.receiptNumber.split('-');
        seq = parseInt(parts[parts.length - 1]) + 1;
      }

      const commissionRate = data.commissionPercent || 0;

      for (const rent of advanceRents) {
        const commissionAmount = rent.amountDue * commissionRate / 100;
        const ownerAmount = rent.amountDue - commissionAmount;

        const payment = await prisma.payment.create({
          data: {
            agencyId: req.agencyId as string,
            contractId: contract.id,
            tenantId: data.tenantId as string,
            rentId: rent.id,
            amount: rent.amountDue,
            method: 'OTHER',
            reference: `Avance loyer ${rent.dueDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`,
            paymentDate: rent.dueDate,
            fees: 0,
            commissionAmount,
            ownerAmount,
            receiptNumber: generateReceiptNumber(agency.slug, year, seq++)
          }
        });

        if (commissionAmount > 0) {
          await prisma.commission.create({
            data: {
              agencyId: req.agencyId as string,
              contractId: contract.id,
              paymentId: payment.id,
              type: 'management',
              amount: commissionAmount,
              rate: commissionRate,
              description: `Commission avance loyer ${rent.dueDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`
            }
          });
        }
      }
    }

    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    if (contract.endDate <= thirtyDaysFromNow) {
      const io = (req.app as any).get('io');
      await createNotification({
        agencyId: req.agencyId,
        type: NotificationType.CONTRACT_EXPIRING,
        title: 'Contrat expirant',
        message: `Le contrat ${contract.reference} expire le ${contract.endDate.toLocaleDateString('fr-FR')}`,
        data: { contractId: contract.id },
        io
      });
    }

    res.status(201).json({ success: true, data: contract });
  } catch (err) { next(err); }
};

function generateRentRecords(startDate: string, endDate: string, amount: number, agencyId: string, monthsInAdvance = 0) {
  const records: any[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);
  const current = new Date(start.getFullYear(), start.getMonth(), 1);

  while (current <= end) {
    const monthEnd = new Date(current.getFullYear(), current.getMonth() + 1, 0);
    const dueDate = new Date(current.getFullYear(), current.getMonth(), Math.min(start.getDate(), monthEnd.getDate()));
    if (dueDate > end) break;

    const isAdvance = records.length < monthsInAdvance;
    records.push({
      agencyId,
      dueDate,
      amountDue: amount,
      amountPaid: isAdvance ? amount : 0,
      status: isAdvance ? PaymentStatus.PAID : PaymentStatus.PENDING,
      paidAt: isAdvance ? dueDate : undefined
    });
    current.setMonth(current.getMonth() + 1);
  }
  return records;
}

export const update = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.contract.findFirst({
      where: { id: req.params.id as string, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!existing) throw new AppError('Contract not found', 404);
    if (existing.status !== ContractStatus.ACTIVE) throw new AppError('Only active contracts can be updated', 400);

    const { buildingId, monthsInAdvance, ...data } = req.body;
    const rentAmount = data.rentAmount ?? existing.rentAmount;
    const chargesAmount = data.chargesAmount ?? existing.chargesAmount;

    const contract = await prisma.contract.update({
      where: { id: req.params.id as string },
      data: {
        ...data,
        startDate: data.startDate ? new Date(data.startDate) : undefined,
        endDate: data.endDate ? new Date(data.endDate) : undefined,
        totalAmount: (rentAmount || 0) + (chargesAmount || 0)
      },
      include: {
        tenant: { select: { id: true, firstName: true, lastName: true } },
        property: { select: { id: true, name: true } },
        unit: { select: { id: true, name: true } }
      }
    });
    res.json({ success: true, data: contract });
  } catch (err) { next(err); }
};

export const terminate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const contract = await prisma.contract.findFirst({
      where: { id: req.params.id as string, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!contract) throw new AppError('Contract not found', 404);
    if (contract.status !== ContractStatus.ACTIVE) throw new AppError('Contract is not active', 400);

    const { endDate, reason } = req.body;

    const updated = await prisma.contract.update({
      where: { id: req.params.id as string },
      data: {
        status: ContractStatus.TERMINATED,
        endDate: endDate ? new Date(endDate) : new Date(),
        notes: reason ? `${contract.notes ? contract.notes + '\n' : ''}Terminated: ${reason}` : contract.notes
      }
    });

    if (contract.unitId) {
      const activeContracts = await prisma.contract.count({
        where: { unitId: contract.unitId, status: 'ACTIVE', id: { not: contract.id }, deletedAt: null }
      });
      if (activeContracts === 0) {
        await prisma.unit.update({
          where: { id: contract.unitId },
          data: { status: 'available' }
        });
      }
    }
    if (contract.propertyId) {
      const activeContracts = await prisma.contract.count({
        where: { propertyId: contract.propertyId, status: 'ACTIVE', id: { not: contract.id }, deletedAt: null }
      });
      if (activeContracts === 0) {
        await prisma.property.update({
          where: { id: contract.propertyId },
          data: { status: 'available' }
        });
      }
    }

    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    if (updated.endDate <= thirtyDaysFromNow) {
      const io = (req.app as any).get('io');
      await createNotification({
        agencyId: req.agencyId,
        type: NotificationType.CONTRACT_EXPIRING,
        title: 'Contrat expirant',
        message: `Le contrat ${updated.reference} a été résilié (expire le ${updated.endDate.toLocaleDateString('fr-FR')})`,
        data: { contractId: updated.id },
        io
      });
    }

    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

export const renew = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const oldContract = await prisma.contract.findFirst({
      where: { id: req.params.id as string, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!oldContract) throw new AppError('Contract not found', 404);

    const agency = await prisma.agency.findUnique({ where: { id: req.agencyId } });
    if (!agency) throw new AppError('Agency not found', 404);

    const data = req.body;
    const year = new Date().getFullYear();
    const lastContract = await prisma.contract.findFirst({
      where: { ...getAgencyFilter(req), reference: { startsWith: `CTR-${agency.slug.toUpperCase()}-${year}` } },
      orderBy: { createdAt: 'desc' }
    });
    let sequence = 1;
    if (lastContract) {
      const parts = lastContract.reference.split('-');
      sequence = parseInt(parts[parts.length - 1]) + 1;
    }
    const reference = generateContractReference(agency.slug, year, sequence);

    const rentAmount = data.rentAmount ?? oldContract.rentAmount;
    const chargesAmount = data.chargesAmount ?? oldContract.chargesAmount;
    const totalAmount = (rentAmount || 0) + (chargesAmount || 0);

    const newContract = await prisma.contract.create({
      data: {
        agencyId: req.agencyId as string,
        propertyId: data.propertyId || oldContract.propertyId,
        unitId: data.unitId || oldContract.unitId,
        tenantId: data.tenantId || oldContract.tenantId,
        ownerId: data.ownerId || oldContract.ownerId,
        reference,
        type: oldContract.type,
        startDate: new Date(data.startDate || oldContract.endDate),
        endDate: data.endDate ? new Date(data.endDate) : new Date(new Date(data.startDate || oldContract.endDate).getTime() + (oldContract.endDate.getTime() - oldContract.startDate.getTime())),
        rentAmount,
        chargesAmount,
        totalAmount,
        depositAmount: data.depositAmount ?? oldContract.depositAmount,
        commissionPercent: data.commissionPercent ?? oldContract.commissionPercent,
        commissionMonths: data.commissionMonths ?? oldContract.commissionMonths,
        terms: data.terms || oldContract.terms,
        notes: data.notes,
        status: ContractStatus.ACTIVE,
        rents: {
          create: generateRentRecords(
            data.startDate || oldContract.endDate,
            data.endDate,
            totalAmount,
            req.agencyId as string
          )
        }
      },
      include: {
        tenant: { select: { id: true, firstName: true, lastName: true } },
        property: { select: { id: true, name: true } },
        unit: { select: { id: true, name: true } }
      }
    });

    await prisma.contract.update({
      where: { id: oldContract.id },
      data: { status: ContractStatus.RENEWED }
    });

    res.status(201).json({ success: true, data: newContract });
  } catch (err) { next(err); }
};

export const archive = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const contract = await prisma.contract.findFirst({
      where: { id: req.params.id as string, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!contract) throw new AppError('Contract not found', 404);
    if (contract.status === ContractStatus.ACTIVE) throw new AppError('Cannot archive an active contract', 400);

    const updated = await prisma.contract.update({
      where: { id: req.params.id as string },
      data: { status: ContractStatus.ARCHIVED }
    });
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

export const getContractStats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const contract = await prisma.contract.findFirst({
      where: { id: req.params.id as string, ...getAgencyFilter(req), deletedAt: null }
    });
    if (!contract) throw new AppError('Contract not found', 404);

    const [rents, payments] = await Promise.all([
      prisma.rent.findMany({
        where: { contractId: contract.id, ...getAgencyFilter(req) },
        orderBy: { dueDate: 'asc' }
      }),
      prisma.payment.aggregate({
        where: { contractId: contract.id, ...getAgencyFilter(req), deletedAt: null },
        _sum: { amount: true, commissionAmount: true, ownerAmount: true }
      })
    ]);

    const totalDue = rents.reduce((sum, r) => sum + r.amountDue, 0);
    const totalPaid = rents.reduce((sum, r) => sum + r.amountPaid, 0);
    const paidRents = rents.filter(r => r.status === 'PAID').length;
    const pendingRents = rents.filter(r => r.status === 'PENDING').length;
    const overdueRents = rents.filter(r => r.status === 'OVERDUE').length;

    res.json({
      success: true,
      data: {
        totalRents: rents.length,
        paidRents,
        pendingRents,
        overdueRents,
        totalDue,
        totalPaid,
        outstandingBalance: totalDue - totalPaid,
        collectionRate: totalDue > 0 ? Math.round((totalPaid / totalDue) * 100) : 0,
        totalPayments: payments._sum.amount || 0,
        totalCommission: payments._sum.commissionAmount || 0,
        totalOwnerAmount: payments._sum.ownerAmount || 0,
        status: contract.status,
        duration: Math.ceil((contract.endDate.getTime() - contract.startDate.getTime()) / (1000 * 60 * 60 * 24 * 30))
      }
    });
  } catch (err) { next(err); }
};
