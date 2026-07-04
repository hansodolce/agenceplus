import { Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AuthRequest, Role } from '../types';
import { AppError } from '../middlewares/errorHandler';
import { hashPassword, comparePassword, generateToken, generateRefreshToken, verifyRefreshToken } from '../utils/helpers';
import { loginSchema, registerSchema, refreshTokenSchema, changePasswordSchema } from '../validators/auth';

export const login = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user = await prisma.user.findFirst({
      where: { email, deletedAt: null },
      include: { agency: true }
    });

    if (!user || !(await comparePassword(password, user.passwordHash))) {
      throw new AppError('Invalid email or password', 401);
    }

    if (!user.isActive) throw new AppError('Account is deactivated', 403);
    if (!user.agency.isActive) throw new AppError('Agency is deactivated', 403);

    const payload = { userId: user.id, agencyId: user.agencyId, role: user.role };
    const token = generateToken(payload);
    const refreshToken = generateRefreshToken(payload);

    await prisma.user.update({
      where: { id: user.id },
      data: { refreshToken, lastLoginAt: new Date() }
    });

    await prisma.auditLog.create({
      data: {
        agencyId: user.agencyId,
        userId: user.id,
        action: 'LOGIN',
        entity: 'User',
        entityId: user.id
      }
    });

    res.json({
      success: true,
      data: {
        token,
        refreshToken,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          avatar: user.avatar,
          agency: {
            id: user.agency.id,
            name: user.agency.name,
            slug: user.agency.slug,
            logo: user.agency.logo
          }
        }
      }
    });
  } catch (err) { next(err); }
};

export const register = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await prisma.user.findFirst({ where: { email: data.email } });
    if (existing) throw new AppError('Email already registered', 409);

    const agency = await prisma.agency.create({
      data: {
        name: data.agencyName,
        slug: data.agencyName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        email: data.email
      }
    });

    const passwordHash = await hashPassword(data.password);
    const user = await prisma.user.create({
      data: {
        agencyId: agency.id,
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        role: Role.AGENCY_ADMIN
      },
      include: { agency: true }
    });

    const payload = { userId: user.id, agencyId: user.agencyId, role: user.role };
    const token = generateToken(payload);
    const refreshToken = generateRefreshToken(payload);

    await prisma.user.update({
      where: { id: user.id },
      data: { refreshToken, lastLoginAt: new Date() }
    });

    res.status(201).json({
      success: true,
      data: {
        token,
        refreshToken,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          agency: { id: agency.id, name: agency.name, slug: agency.slug }
        }
      }
    });
  } catch (err) { next(err); }
};

export const refresh = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = refreshTokenSchema.parse(req.body);
    const decoded = verifyRefreshToken(refreshToken);

    const user = await prisma.user.findFirst({
      where: { id: decoded.userId, refreshToken, deletedAt: null },
      include: { agency: true }
    });

    if (!user) throw new AppError('Invalid refresh token', 401);
    if (!user.isActive) throw new AppError('Account is deactivated', 403);

    const payload = { userId: user.id, agencyId: user.agencyId, role: user.role };
    const newToken = generateToken(payload);
    const newRefreshToken = generateRefreshToken(payload);

    await prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: newRefreshToken }
    });

    res.json({
      success: true,
      data: { token: newToken, refreshToken: newRefreshToken }
    });
  } catch (err) { next(err); }
};

export const me = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findFirst({
      where: { id: req.user!.userId, deletedAt: null },
      include: {
        agency: true,
        _count: {
          select: {
            agency: {
              _count: { select: { properties: true, tenants: true, contracts: true } }
            }
          }
        }
      }
    });

    if (!user) throw new AppError('User not found', 404);

    res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
        agency: user.agency
      }
    });
  } catch (err) { next(err); }
};

export const changePassword = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });
    if (!user) throw new AppError('User not found', 404);
    if (!(await comparePassword(currentPassword, user.passwordHash))) {
      throw new AppError('Current password is incorrect', 400);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(newPassword) }
    });

    res.json({ success: true, message: 'Password changed successfully' });
  } catch (err) { next(err); }
};

export const logout = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    await prisma.user.update({
      where: { id: req.user!.userId },
      data: { refreshToken: null }
    });
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) { next(err); }
};
