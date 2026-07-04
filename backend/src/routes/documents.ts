import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/documents';

export const documentsRouter = Router();

documentsRouter.use(authenticate);

documentsRouter.get('/', controller.list);
documentsRouter.get('/:id', controller.getById);
documentsRouter.post('/', controller.create);
documentsRouter.delete('/:id', controller.remove);
