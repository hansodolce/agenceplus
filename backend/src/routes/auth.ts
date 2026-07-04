import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middlewares/auth';
import * as authController from '../controllers/auth';

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Trop de tentatives. Réessayez dans une minute.' }
});

authRouter.post('/login', loginLimiter, authController.login);
authRouter.post('/register', authController.register);
authRouter.post('/refresh', authController.refresh);
authRouter.get('/me', authenticate, authController.me);
authRouter.put('/change-password', authenticate, authController.changePassword);
authRouter.post('/logout', authenticate, authController.logout);
