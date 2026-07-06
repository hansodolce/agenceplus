import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { PrismaClient } from '@prisma/client';
import { errorHandler } from './middlewares/errorHandler';
import { authRouter } from './routes/auth';
import { agenciesRouter } from './routes/agencies';
import { buildingsRouter } from './routes/buildings';
import { propertiesRouter } from './routes/properties';
import { ownersRouter } from './routes/owners';
import { tenantsRouter } from './routes/tenants';
import { contractsRouter } from './routes/contracts';
import { paymentsRouter } from './routes/payments';
import rentsRouter from './routes/rents';
import { commissionsRouter } from './routes/commissions';
import { settlementsRouter } from './routes/settlements';
import { maintenanceRouter } from './routes/maintenance';
import { providersRouter } from './routes/providers';
import { inspectionsRouter } from './routes/inspections';
import { documentsRouter } from './routes/documents';
import { dashboardRouter } from './routes/dashboard';
import { reportsRouter } from './routes/reports';
import { notificationsRouter } from './routes/notifications';
import { uploadsRouter } from './routes/uploads';
import { chargesRouter } from './routes/charges';
import { activityRouter } from './routes/activity';
import { searchRouter } from './routes/search';
import { depositsRouter } from './routes/deposits';
import { settingsRouter } from './routes/settings';
import { contactRouter } from './routes/contact';

export const prisma = new PrismaClient();
const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  }
});

app.set('io', io);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

app.use('/api/auth', authRouter);
app.use('/api/agencies', agenciesRouter);
app.use('/api/buildings', buildingsRouter);
app.use('/api/properties', propertiesRouter);
app.use('/api/owners', ownersRouter);
app.use('/api/tenants', tenantsRouter);
app.use('/api/contracts', contractsRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/rents', rentsRouter);
app.use('/api/commissions', commissionsRouter);
app.use('/api/settlements', settlementsRouter);
app.use('/api/maintenance', maintenanceRouter);
app.use('/api/providers', providersRouter);
app.use('/api/inspections', inspectionsRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api', uploadsRouter);
app.use('/api/charges', chargesRouter);
app.use('/api/activity', activityRouter);
app.use('/api/search', searchRouter);
app.use('/api/deposits', depositsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/contact', contactRouter);

app.get('/api/health', (_, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use(errorHandler);

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  socket.on('join-agency', (agencyId: string) => {
    socket.join(`agency:${agencyId}`);
  });
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

export { app, io };
