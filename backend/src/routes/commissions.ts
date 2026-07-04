import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/commissions';

export const commissionsRouter = Router();

commissionsRouter.use(authenticate);

commissionsRouter.get('/stats/overview', controller.getCommissionStats);
commissionsRouter.get('/', controller.list);
commissionsRouter.get('/:id', controller.getById);
