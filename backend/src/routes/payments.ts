import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/payments';

export const paymentsRouter = Router();

paymentsRouter.use(authenticate);

paymentsRouter.get('/stats/overview', controller.getPaymentStats);
paymentsRouter.get('/export', controller.exportPayments);
paymentsRouter.get('/', controller.list);
paymentsRouter.get('/:id', controller.getById);
paymentsRouter.post('/', controller.create);
paymentsRouter.delete('/:id', controller.remove);
