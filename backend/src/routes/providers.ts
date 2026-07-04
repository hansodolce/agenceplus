import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/providers';

export const providersRouter = Router();

providersRouter.use(authenticate);

providersRouter.get('/', controller.list);
providersRouter.get('/:id', controller.getById);
providersRouter.get('/:id/stats', controller.getProviderStats);
providersRouter.post('/', controller.create);
providersRouter.put('/:id', controller.update);
providersRouter.delete('/:id', controller.remove);
