import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/activity';

export const activityRouter = Router();

activityRouter.use(authenticate);

activityRouter.get('/', controller.list);
activityRouter.get('/:id', controller.getById);
activityRouter.get('/user/:userId', controller.getUserActivity);
