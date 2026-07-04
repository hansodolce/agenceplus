import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/tenants';

export const tenantsRouter = Router();

tenantsRouter.use(authenticate);

tenantsRouter.get('/', controller.list);
tenantsRouter.get('/:id', controller.getById);
tenantsRouter.get('/:id/stats', controller.getTenantStats);
tenantsRouter.get('/:id/payments', controller.getTenantPaymentHistory);
tenantsRouter.post('/', controller.create);
tenantsRouter.put('/:id', controller.update);
tenantsRouter.delete('/:id', controller.remove);
