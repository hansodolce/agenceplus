import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/owners';

export const ownersRouter = Router();

ownersRouter.use(authenticate);

ownersRouter.get('/', controller.list);
ownersRouter.get('/:id', controller.getById);
ownersRouter.get('/:id/stats', controller.getOwnerStats);
ownersRouter.post('/', controller.create);
ownersRouter.put('/:id', controller.update);
ownersRouter.delete('/:id', controller.remove);
