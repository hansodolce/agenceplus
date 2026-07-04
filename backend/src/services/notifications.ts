import { prisma } from '../index';
import { NotificationType } from '@prisma/client';

const typeToPreferenceKey: Record<string, string> = {
  PAYMENT_RECEIVED: 'paymentReceived',
  PAYMENT_OVERDUE: 'rentReminder',
  CONTRACT_EXPIRING: 'contractEnding',
  MAINTENANCE_ASSIGNED: 'maintenanceRequest',
  MAINTENANCE_RESOLVED: 'maintenanceRequest',
  INSPECTION_SCHEDULED: 'inspectionDue',
  DOCUMENT_UPLOADED: 'paymentReceived',
  NEW_TENANT: 'newTenant',
  NEW_OWNER: 'newOwner',
  SETTLEMENT_READY: 'settlementReady',
  SYSTEM: 'paymentReceived',
};

export async function createNotification(params: {
  agencyId: string;
  userId?: string | null;
  type: NotificationType;
  title: string;
  message?: string | null;
  data?: Record<string, unknown>;
  io?: any;
}) {
  const { agencyId, userId, type, title, message, data, io } = params;

  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { settings: true }
  });
  const settings = (agency?.settings as any)?.notifications || {};
  const prefKey = typeToPreferenceKey[type];
  if (prefKey && settings[prefKey] === false) {
    return null;
  }

  const notification = await prisma.notification.create({
    data: {
      agencyId,
      userId: userId || null,
      type,
      title,
      message: message || null,
      data: (data || {}) as any,
    },
  });

  if (io) {
    if (userId) {
      io.to(`user:${userId}`).emit('notification', notification);
    } else {
      io.to(`agency:${agencyId}`).emit('notification', notification);
    }
  }

  return notification;
}
