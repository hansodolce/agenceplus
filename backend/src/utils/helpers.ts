import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { JwtPayload } from '../types';

export function generateUUID(): string {
  return uuidv4();
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateToken(payload: JwtPayload): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET environment variable is not set');
  return jwt.sign(payload as object, secret, {
    expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any
  });
}

export function generateRefreshToken(payload: JwtPayload): string {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new Error('JWT_REFRESH_SECRET environment variable is not set');
  return jwt.sign(payload as object, secret, {
    expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as any
  });
}

export function verifyRefreshToken(token: string): JwtPayload {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new Error('JWT_REFRESH_SECRET environment variable is not set');
  return jwt.verify(token, secret) as JwtPayload;
}

export function generateContractReference(agencySlug: string, year: number, sequence: number): string {
  return `CTR-${agencySlug.toUpperCase()}-${year}-${String(sequence).padStart(5, '0')}`;
}

export function generateReceiptNumber(agencySlug: string, year: number, sequence: number): string {
  return `RCP-${agencySlug.toUpperCase()}-${year}-${String(sequence).padStart(5, '0')}`;
}

export function calculateLateDays(dueDate: Date): number {
  const now = new Date();
  const diff = now.getTime() - dueDate.getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

export function calculateLateFee(amount: number, lateDays: number, rate: number = 0.005): number {
  if (lateDays <= 0) return 0;
  return Math.round(amount * rate * lateDays * 100) / 100;
}

export function sanitizeFileName(filename: string): string {
  return filename.replace(/[^a-zA-Z0-9._-]/g, '_');
}
