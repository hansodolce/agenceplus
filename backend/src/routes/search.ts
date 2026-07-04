import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import { searchAll } from '../controllers/search';

export const searchRouter = Router();
searchRouter.use(authenticate);
searchRouter.get('/', searchAll);
