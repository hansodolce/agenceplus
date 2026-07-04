import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getAgencyFilter } from '../middlewares/auth';

function serializeBigInt<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_key, current) => (typeof current === 'bigint' ? current.toString() : current))
  );
}

export const getFinancialReport = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { startDate, endDate } = req.query;
    if (!startDate || !endDate) throw new AppError('startDate and endDate are required', 400);

    const { agencyId } = getAgencyFilter(req);
    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    const [payments, expenses, commissions, rentSummary] = await Promise.all([
      prisma.payment.aggregate({
        where: { agencyId, deletedAt: null, paymentDate: { gte: start, lte: end } },
        _sum: { amount: true, commissionAmount: true, ownerAmount: true, fees: true },
        _count: true
      }),
      prisma.expense.aggregate({
        where: { agencyId, deletedAt: null, date: { gte: start, lte: end } },
        _sum: { amount: true },
        _count: true
      }),
      prisma.commission.aggregate({
        where: { agencyId, calculatedAt: { gte: start, lte: end } },
        _sum: { amount: true },
        _count: true
      }),
      prisma.rent.aggregate({
        where: { agencyId, dueDate: { gte: start, lte: end } },
        _sum: { amountDue: true, amountPaid: true },
        _count: true
      })
    ]);

    const expensesByCategory = await prisma.expense.groupBy({
      by: ['category'],
      where: { agencyId, deletedAt: null, date: { gte: start, lte: end } },
      _sum: { amount: true },
      _count: true
    });

    const income = payments._sum.amount || 0;
    const totalExpenses = expenses._sum.amount || 0;
    const totalCommissions = commissions._sum.amount || 0;
    const netIncome = income - totalExpenses - totalCommissions;

    res.json({
      success: true,
      data: {
        period: { start, end },
        summary: {
          totalIncome: income,
          totalExpenses,
          totalCommissions,
          netIncome,
          transactionCount: payments._count,
          expenseCount: expenses._count
        },
        rentSummary: {
          totalDue: rentSummary._sum.amountDue || 0,
          totalPaid: rentSummary._sum.amountPaid || 0,
          collectionRate: rentSummary._sum.amountDue
            ? Math.round(((rentSummary._sum.amountPaid || 0) / rentSummary._sum.amountDue) * 100)
            : 0
        },
        expensesByCategory: expensesByCategory.map(e => ({
          category: e.category,
          amount: e._sum.amount || 0,
          count: e._count
        })),
        metadata: {
          generatedAt: new Date().toISOString(),
          agencyId,
          type: 'financial'
        }
      }
    });
  } catch (err) { next(err); }
};

export const getOccupancyReport = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { agencyId } = getAgencyFilter(req);

    const [totalUnits, occupiedUnits, byBuilding, byType, occupiedDetails] = await Promise.all([
      prisma.unit.count({ where: { agencyId, deletedAt: null } }),
      prisma.unit.count({ where: { agencyId, status: 'occupied', deletedAt: null } }),
      prisma.unit.groupBy({
        by: ['buildingId', 'status'],
        where: { agencyId, deletedAt: null },
        _count: true
      }),
      prisma.unit.groupBy({
        by: ['type', 'status'],
        where: { agencyId, deletedAt: null },
        _count: true
      }),
      prisma.unit.findMany({
        where: { agencyId, status: 'occupied', deletedAt: null },
        include: {
          building: { select: { id: true, name: true, address: true, city: true } },
          contracts: {
            where: { status: 'ACTIVE', deletedAt: null },
            take: 1,
            include: { tenant: { select: { firstName: true, lastName: true, phone: true } } }
          }
        },
        orderBy: [{ building: { name: 'asc' } }, { name: 'asc' }]
      })
    ]);

    const occupancyRate = totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 100) : 0;

    res.json({
      success: true,
      data: {
        summary: {
          totalUnits,
          occupiedUnits,
          availableUnits: totalUnits - occupiedUnits,
          occupancyRate,
          vacancyRate: 100 - occupancyRate
        },
        byType,
        byBuilding,
        occupiedUnitsDetail: occupiedDetails.map((unit) => ({
          id: unit.id,
          name: unit.name,
          type: unit.type,
          rentAmount: unit.rentAmount || 0,
          building: unit.building ? {
            id: unit.building.id,
            name: unit.building.name,
            address: unit.building.address,
            city: unit.building.city,
          } : null,
          tenant: unit.contracts[0]?.tenant ? {
            firstName: unit.contracts[0].tenant.firstName,
            lastName: unit.contracts[0].tenant.lastName,
            phone: unit.contracts[0].tenant.phone,
          } : null,
          contractReference: unit.contracts[0]?.reference ?? null,
        })),
        metadata: {
          generatedAt: new Date().toISOString(),
          agencyId,
          type: 'occupancy'
        }
      }
    });
  } catch (err) { next(err); }
};

export const getCommissionReport = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { startDate, endDate } = req.query;
    if (!startDate || !endDate) throw new AppError('startDate and endDate are required', 400);

    const { agencyId } = getAgencyFilter(req);
    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    const [totalStats, byType, byContract, monthly] = await Promise.all([
      prisma.commission.aggregate({
        where: { agencyId, calculatedAt: { gte: start, lte: end } },
        _sum: { amount: true },
        _avg: { rate: true },
        _count: true
      }),
      prisma.commission.groupBy({
        by: ['type'],
        where: { agencyId, calculatedAt: { gte: start, lte: end } },
        _sum: { amount: true },
        _count: true
      }),
      prisma.commission.groupBy({
        by: ['contractId'],
        where: { agencyId, calculatedAt: { gte: start, lte: end } },
        _sum: { amount: true },
        _count: true
      }),
      prisma.$queryRaw`
        SELECT
          DATE_TRUNC('month', "calculatedAt") as month,
          SUM(amount) as total,
          COUNT(*) as count
        FROM "Commission"
        WHERE "agencyId"::TEXT = ${agencyId}
          AND "calculatedAt" >= ${start}
          AND "calculatedAt" <= ${end}
        GROUP BY month
        ORDER BY month ASC
      `
    ]);

    res.json({
      success: true,
      data: {
        period: { start, end },
        summary: {
          totalCommissions: totalStats._sum.amount || 0,
          averageRate: totalStats._avg.rate || 0,
          totalTransactions: totalStats._count
        },
        byType: byType.map(t => ({ type: t.type, amount: t._sum.amount || 0, count: t._count })),
        monthlyTrend: serializeBigInt(monthly),
        metadata: {
          generatedAt: new Date().toISOString(),
          agencyId,
          type: 'commission'
        }
      }
    });
  } catch (err) { next(err); }
};

export const getOwnerReport = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const ownerId = req.params.ownerId;
    const { startDate, endDate } = req.query;
    if (!ownerId || !startDate || !endDate) throw new AppError('ownerId, startDate and endDate are required', 400);

    const { agencyId } = getAgencyFilter(req);
    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    const owner = await prisma.owner.findFirst({
      where: { id: ownerId as string, agencyId, deletedAt: null }
    });
    if (!owner) throw new AppError('Owner not found', 404);

    const [contracts, payments, properties, settlements] = await Promise.all([
      prisma.contract.findMany({
        where: { ownerId: owner.id, agencyId, deletedAt: null },
        include: {
          tenant: { select: { firstName: true, lastName: true } },
          property: { select: { name: true } },
          unit: { select: { name: true } }
        }
      }),
      prisma.payment.aggregate({
        where: {
          contract: { ownerId: owner.id },
          agencyId,
          deletedAt: null,
          paymentDate: { gte: start, lte: end }
        },
        _sum: { amount: true, commissionAmount: true, ownerAmount: true },
        _count: true
      }),
      prisma.property.findMany({
        where: { ownerId: owner.id, agencyId, deletedAt: null },
        select: { id: true }
      }),
      prisma.ownerSettlement.findMany({
        where: { ownerId: owner.id, agencyId, periodStart: { gte: start }, periodEnd: { lte: end } },
        orderBy: { periodStart: 'asc' }
      })
    ]);

    const expenseSummary = properties.length > 0
      ? await prisma.expense.aggregate({
        where: {
          propertyId: { in: properties.map((property) => property.id) },
          agencyId,
          deletedAt: null,
          date: { gte: start, lte: end }
        },
        _sum: { amount: true }
      })
      : { _sum: { amount: 0 } };

    const totalIncome = payments._sum.amount || 0;
    const totalCommission = payments._sum.commissionAmount || 0;
    const totalOwnerAmount = payments._sum.ownerAmount || 0;
    const totalExpenses = expenseSummary._sum.amount || 0;

    res.json({
      success: true,
      data: {
        owner: {
          id: owner.id,
          name: `${owner.firstName} ${owner.lastName}`,
          phone: owner.phone,
          email: owner.email,
          bankAccount: owner.bankAccount,
          bankName: owner.bankName
        },
        period: { start, end },
        summary: {
          totalIncome,
          totalCommission,
          totalOwnerAmount,
          totalExpenses,
          netAmount: totalOwnerAmount - totalExpenses,
          transactionCount: payments._count
        },
        contracts: contracts.map(c => ({
          reference: c.reference,
          tenant: `${c.tenant.firstName} ${c.tenant.lastName}`,
          property: c.property?.name || c.unit?.name || 'N/A',
          rentAmount: c.rentAmount,
          status: c.status
        })),
        settlements: serializeBigInt(settlements),
        metadata: {
          generatedAt: new Date().toISOString(),
          agencyId,
          type: 'owner_statement'
        }
      }
    });
  } catch (err) { next(err); }
};

export const getBuildingReport = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const buildingId = req.params.buildingId;
    const { startDate, endDate } = req.query;
    if (!buildingId || !startDate || !endDate) throw new AppError('buildingId, startDate and endDate are required', 400);

    const { agencyId } = getAgencyFilter(req);
    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    const building = await prisma.building.findFirst({
      where: { id: buildingId as string, agencyId, deletedAt: null },
      include: { owner: { select: { firstName: true, lastName: true } } }
    });
    if (!building) throw new AppError('Building not found', 404);

    const [units, floors, contracts, payments, expenses] = await Promise.all([
      prisma.unit.findMany({
        where: { buildingId: building.id, agencyId, deletedAt: null },
        include: { floor: { select: { name: true, number: true } } }
      }),
      prisma.floor.findMany({
        where: { buildingId: building.id, agencyId },
        orderBy: { number: 'asc' }
      }),
      prisma.contract.findMany({
        where: { unit: { buildingId: building.id }, agencyId, deletedAt: null },
        include: { tenant: { select: { firstName: true, lastName: true } } }
      }),
      prisma.payment.aggregate({
        where: { contract: { unit: { buildingId: building.id } }, agencyId, deletedAt: null, paymentDate: { gte: start, lte: end } },
        _sum: { amount: true }
      }),
      prisma.expense.aggregate({
        where: { buildingId: building.id, agencyId, deletedAt: null, date: { gte: start, lte: end } },
        _sum: { amount: true }
      })
    ]);

    const totalUnits = units.length;
    const occupiedUnits = units.filter(u => u.status === 'occupied').length;
    const occupancyRate = totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 100) : 0;

    res.json({
      success: true,
      data: {
        building: {
          id: building.id,
          name: building.name,
          address: building.address,
          city: building.city,
          owner: building.owner ? `${building.owner.firstName} ${building.owner.lastName}` : 'N/A',
          totalFloors: building.totalFloors,
          totalUnits: building.totalUnits
        },
        period: { start, end },
        summary: {
          totalUnits,
          occupiedUnits,
          availableUnits: totalUnits - occupiedUnits,
          occupancyRate,
          totalRevenue: payments._sum.amount || 0,
          totalExpenses: expenses._sum.amount || 0,
          netIncome: (payments._sum.amount || 0) - (expenses._sum.amount || 0),
          activeContracts: contracts.filter(c => c.status === 'ACTIVE').length
        },
        floors: floors.map(f => ({
          name: f.name,
          number: f.number,
          units: units.filter(u => u.floorId === f.id).length
        })),
        units: units.map(u => ({
          name: u.name,
          type: u.type,
          floor: u.floor?.name || 'N/A',
          status: u.status,
          rentAmount: u.rentAmount
        })),
        contracts: contracts.map(c => ({
          reference: c.reference,
          tenant: `${c.tenant.firstName} ${c.tenant.lastName}`,
          status: c.status,
          rentAmount: c.rentAmount
        })),
        metadata: {
          generatedAt: new Date().toISOString(),
          agencyId,
          type: 'building_performance'
        }
      }
    });
  } catch (err) { next(err); }
};
