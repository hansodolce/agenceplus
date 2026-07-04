import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/settlements';

export const settlementsRouter = Router();

settlementsRouter.use(authenticate);

settlementsRouter.get('/pending-owners', controller.getPendingOwners);
settlementsRouter.get('/available-months', controller.getAvailableMonths);
settlementsRouter.get('/stats/overview', controller.getSettlementStats);
settlementsRouter.get('/preview', controller.preview);
settlementsRouter.get('/', controller.list);
settlementsRouter.get('/:id/report', controller.getReport);
settlementsRouter.get('/:id', controller.getById);
settlementsRouter.post('/', controller.create);
settlementsRouter.patch('/:id/status', controller.updateStatus);
