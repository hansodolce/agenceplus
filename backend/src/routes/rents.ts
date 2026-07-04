import { Router } from 'express';
import { list, getById } from '../controllers/rents';
import { authenticate } from '../middlewares/auth';

const router = Router();

router.use(authenticate);

router.get('/', list);
router.get('/:id', getById);

export default router;
