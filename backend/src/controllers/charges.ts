import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getAgencyFilter } from '../middlewares/auth';

const DEFAULT_TEMPLATES = [
  { key: 'cleaning', label: 'Nettoyage', defaultAmount: 15, unit: 'monthly', type: 'COMMON' },
  { key: 'security', label: 'Sécurité', defaultAmount: 25, unit: 'monthly', type: 'COMMON' },
  { key: 'guarding', label: 'Gardiennage', defaultAmount: 20, unit: 'monthly', type: 'COMMON' },
  { key: 'water', label: 'Eau', defaultAmount: 10, unit: 'monthly', type: 'CONSUMPTION' },
  { key: 'internet', label: 'Internet', defaultAmount: 15, unit: 'monthly', type: 'SERVICE' },
  { key: 'elevator', label: 'Ascenseur', defaultAmount: 12, unit: 'monthly', type: 'MAINTENANCE' },
  { key: 'garbage', label: 'Ordures ménagères', defaultAmount: 8, unit: 'monthly', type: 'TAX' },
  { key: 'green_space', label: 'Espaces verts', defaultAmount: 10, unit: 'monthly', type: 'MAINTENANCE' },
  { key: 'electricity_common', label: 'Électricité parties communes', defaultAmount: 8, unit: 'monthly', type: 'COMMON' },
  { key: 'parking', label: 'Parking', defaultAmount: 30, unit: 'monthly', type: 'SERVICE' },
  { key: 'pool', label: 'Piscine', defaultAmount: 15, unit: 'monthly', type: 'SERVICE' },
  { key: 'gym', label: 'Salle de sport', defaultAmount: 10, unit: 'monthly', type: 'SERVICE' },
  { key: 'agency_fees', label: 'Frais de gestion', defaultAmount: 5, unit: 'monthly', type: 'FEE' },
  { key: 'other', label: 'Autres charges', defaultAmount: 0, unit: 'monthly', type: 'OTHER' },
];

export const listTemplates = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const agency = await prisma.agency.findUnique({
      where: { id: req.agencyId },
      select: { settings: true },
    });
    const saved = (agency?.settings as Record<string, any>)?.chargeTemplates;
    const templates = Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_TEMPLATES;
    res.json({ success: true, data: templates });
  } catch (err) { next(err); }
};

export const saveTemplates = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { charges } = req.body;
    if (!Array.isArray(charges)) throw new AppError('Charges must be an array', 400);

    const agency = await prisma.agency.findFirst({
      where: { id: req.agencyId },
    });
    if (!agency) throw new AppError('Agency not found', 404);

    const settings = (agency.settings as Record<string, any>) || {};
    settings.chargeTemplates = charges;

    await prisma.agency.update({
      where: { id: req.agencyId },
      data: { settings },
    });

    res.json({ success: true, data: charges });
  } catch (err) { next(err); }
};

export const getChargesForProperty = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const property = await prisma.property.findFirst({
      where: { id: req.params.propertyId, ...getAgencyFilter(req), deletedAt: null },
    });
    if (!property) throw new AppError('Property not found', 404);

    const charges = (property.charges as any[]) || [];

    const agency = await prisma.agency.findUnique({
      where: { id: req.agencyId },
      select: { settings: true },
    });
    const templates = (agency?.settings as Record<string, any>)?.chargeTemplates || DEFAULT_TEMPLATES;

    res.json({
      success: true,
      data: {
        propertyId: property.id,
        charges,
        templates,
        total: charges.reduce((sum: number, c: any) => sum + (c.amount || 0), 0),
      },
    });
  } catch (err) { next(err); }
};

export const getChargesForUnit = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const unit = await prisma.unit.findFirst({
      where: { id: req.params.unitId, ...getAgencyFilter(req), deletedAt: null },
    });
    if (!unit) throw new AppError('Unit not found', 404);

    const charges = (unit.charges as any[]) || [];

    const agency = await prisma.agency.findUnique({
      where: { id: req.agencyId },
      select: { settings: true },
    });
    const templates = (agency?.settings as Record<string, any>)?.chargeTemplates || DEFAULT_TEMPLATES;

    res.json({
      success: true,
      data: {
        unitId: unit.id,
        charges,
        templates,
        total: charges.reduce((sum: number, c: any) => sum + (c.amount || 0), 0),
        propertyChargesAmount: unit.chargesAmount || 0,
      },
    });
  } catch (err) { next(err); }
};
