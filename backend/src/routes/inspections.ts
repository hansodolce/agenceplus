import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/inspections';

export const inspectionsRouter = Router();

inspectionsRouter.use(authenticate);

inspectionsRouter.get('/', controller.list);
inspectionsRouter.get('/:id', controller.getById);
inspectionsRouter.post('/', controller.create);
inspectionsRouter.put('/:id', controller.update);
inspectionsRouter.delete('/:id', controller.remove);
