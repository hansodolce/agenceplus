import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth';
import * as controller from '../controllers/agencies';
import { Role } from '../types';

export const agenciesRouter = Router();

agenciesRouter.use(authenticate);

agenciesRouter.get('/stats/global', authorize(Role.SUPER_ADMIN), controller.getGlobalStats);
agenciesRouter.get('/', authorize(Role.SUPER_ADMIN), controller.list);
agenciesRouter.get('/:id', controller.getById);

agenciesRouter.put('/:id', async (req, res, next) => {
  if (req.user?.role === Role.SUPER_ADMIN) {
    return controller.update(req, res, next);
  }
  if (req.agencyId !== req.params.id) {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  return controller.update(req, res, next);
});

agenciesRouter.post('/', authorize(Role.SUPER_ADMIN), controller.create);
agenciesRouter.patch('/:id/toggle-active', authorize(Role.SUPER_ADMIN), controller.toggleActive);
