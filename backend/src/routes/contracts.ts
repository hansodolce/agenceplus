import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/contracts';

export const contractsRouter = Router();

contractsRouter.use(authenticate);

contractsRouter.get('/stats/overview', controller.getContractStats);
contractsRouter.get('/', controller.list);
contractsRouter.get('/:id', controller.getById);
contractsRouter.post('/', controller.create);
contractsRouter.post('/:id/terminate', controller.terminate);
contractsRouter.post('/:id/renew', controller.renew);
contractsRouter.post('/:id/archive', controller.archive);
contractsRouter.put('/:id', controller.update);
