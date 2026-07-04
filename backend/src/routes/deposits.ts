import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/deposits';

export const depositsRouter = Router();

depositsRouter.use(authenticate);

depositsRouter.get('/', controller.list);
depositsRouter.post('/:id/refund', controller.refund);
