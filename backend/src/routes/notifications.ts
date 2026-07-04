import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/notifications';

export const notificationsRouter = Router();

notificationsRouter.use(authenticate);

notificationsRouter.get('/', controller.list);
notificationsRouter.patch('/read-all', controller.markAllAsRead);
notificationsRouter.patch('/:id/read', controller.markAsRead);
