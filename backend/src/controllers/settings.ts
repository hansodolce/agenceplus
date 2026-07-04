import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { getAgencyFilter } from '../middlewares/auth';

export const getSettings = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { agencyId } = getAgencyFilter(req);
    const agency = await prisma.agency.findUnique({
      where: { id: agencyId },
    });
    if (!agency) throw new AppError('Agency not found', 404);
    const { settings, ...contact } = agency;
    res.json({
      success: true,
      data: {
        settings: (settings as any) || {},
        contact: {
          id: contact.id,
          name: contact.name,
          slug: contact.slug,
          email: contact.email,
          phone: contact.phone,
          logo: contact.logo,
          address: contact.address,
          city: contact.city,
          country: contact.country,
          taxId: contact.taxId,
          website: contact.website,
        },
      }
    });
  } catch (err) { next(err); }
};

export const updateNotifications = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { agencyId } = getAgencyFilter(req);
    const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
    if (!agency) throw new AppError('Agency not found', 404);

    const current = (agency.settings as any) || {};
    const updated = await prisma.agency.update({
      where: { id: agencyId },
      data: { settings: { ...current, notifications: req.body } }
    });

    res.json({ success: true, data: (updated.settings as any)?.notifications || {} });
  } catch (err) { next(err); }
};

export const updateCommissions = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { agencyId } = getAgencyFilter(req);
    const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
    if (!agency) throw new AppError('Agency not found', 404);

    const current = (agency.settings as any) || {};
    const updated = await prisma.agency.update({
      where: { id: agencyId },
      data: { settings: { ...current, commissions: req.body } }
    });

    res.json({ success: true, data: (updated.settings as any)?.commissions || {} });
  } catch (err) { next(err); }
};
