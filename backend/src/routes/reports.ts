import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/reports';

export const reportsRouter = Router();

reportsRouter.use(authenticate);

reportsRouter.get('/financial', controller.getFinancialReport);
reportsRouter.get('/occupancy', controller.getOccupancyReport);
reportsRouter.get('/commissions', controller.getCommissionReport);
reportsRouter.get('/owner/:ownerId', controller.getOwnerReport);
reportsRouter.get('/building/:buildingId', controller.getBuildingReport);
