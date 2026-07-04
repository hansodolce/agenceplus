import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/properties';

export const propertiesRouter = Router();

propertiesRouter.use(authenticate);

propertiesRouter.get('/', controller.list);
propertiesRouter.get('/:id', controller.getById);
propertiesRouter.get('/:id/stats', controller.getPropertyStats);
propertiesRouter.post('/', controller.create);
propertiesRouter.put('/:id', controller.update);
propertiesRouter.delete('/:id', controller.remove);
