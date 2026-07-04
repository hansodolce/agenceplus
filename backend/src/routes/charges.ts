import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/charges';

export const chargesRouter = Router();

chargesRouter.use(authenticate);

chargesRouter.get('/', controller.listTemplates);
chargesRouter.put('/', controller.saveTemplates);
chargesRouter.get('/property/:propertyId', controller.getChargesForProperty);
chargesRouter.get('/unit/:unitId', controller.getChargesForUnit);
