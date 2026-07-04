import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/settings';

export const settingsRouter = Router();

settingsRouter.use(authenticate);

settingsRouter.get('/', controller.getSettings);
settingsRouter.put('/notifications', controller.updateNotifications);
settingsRouter.put('/commissions', controller.updateCommissions);
