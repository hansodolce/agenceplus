import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import * as controller from '../controllers/dashboard';

export const dashboardRouter = Router();

dashboardRouter.use(authenticate);

dashboardRouter.get('/kpis', controller.getKPIs);
dashboardRouter.get('/revenue-chart', controller.getRevenueChart);
dashboardRouter.get('/occupancy-chart', controller.getOccupancyChart);
dashboardRouter.get('/payment-chart', controller.getPaymentChart);
dashboardRouter.get('/property-distribution', controller.getPropertyDistribution);
dashboardRouter.get('/recent-activity', controller.getRecentActivity);
