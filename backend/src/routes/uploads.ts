import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import { uploadSingle, uploadImages as uploadImagesMiddleware } from '../services/upload.service';
import * as controller from '../controllers/uploads';

export const uploadsRouter = Router();

uploadsRouter.post('/upload', authenticate, (req, res, next) => {
  uploadSingle(req, res, (err) => {
    if (err) return next(err);
    controller.uploadFile(req, res, next);
  });
});

uploadsRouter.post('/upload/images', authenticate, (req, res, next) => {
  uploadImagesMiddleware(req, res, (err) => {
    if (err) return next(err);
    controller.uploadImages(req, res, next);
  });
});

uploadsRouter.delete('/upload/:id', authenticate, controller.deleteFileController);

uploadsRouter.get('/upload/:filename', authenticate, controller.getFile);

uploadsRouter.get('/files', authenticate, controller.listFiles);
