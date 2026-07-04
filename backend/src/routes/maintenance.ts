import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/maintenance';

export const maintenanceRouter = Router();

maintenanceRouter.use(authenticate);

maintenanceRouter.get('/stats/overview', controller.getMaintenanceStats);
maintenanceRouter.get('/', controller.list);
maintenanceRouter.get('/:id', controller.getById);
maintenanceRouter.post('/', controller.create);
maintenanceRouter.patch('/:id/status', controller.updateStatus);
maintenanceRouter.patch('/:id/assign', controller.assign);
