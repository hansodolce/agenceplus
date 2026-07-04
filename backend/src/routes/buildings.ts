import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/buildings';

export const buildingsRouter = Router();

buildingsRouter.use(authenticate);

buildingsRouter.get('/units', controller.getUnits);
buildingsRouter.get('/', controller.list);
buildingsRouter.get('/:id/stats', controller.getBuildingStats);
buildingsRouter.get('/:id', controller.getById);
buildingsRouter.post('/', controller.create);
buildingsRouter.post('/:buildingId/floors', controller.createFloor);
buildingsRouter.post('/:buildingId/units', controller.createUnit);
buildingsRouter.put('/:id', controller.update);
buildingsRouter.put('/floors/:id', controller.updateFloor);
buildingsRouter.put('/units/:id', controller.updateUnit);
buildingsRouter.delete('/:id', controller.remove);
buildingsRouter.delete('/floors/:id', controller.deleteFloor);
buildingsRouter.delete('/units/:id', controller.deleteUnit);
