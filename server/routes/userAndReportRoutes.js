import { Router } from 'express';
import * as reportAndUserController from '../controllers/reportAndUserController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import {
  validateBody,
  validateObjectId,
  validateQuery,
} from '../middleware/validateMiddleware.js';
import {
  changePasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from '../validations/budgetAndUserValidation.js';
import { reportExportQuerySchema } from '../validations/queryValidation.js';

export const userRouter = Router();
userRouter.use(authenticate);
userRouter.get('/profile', reportAndUserController.getProfile);
userRouter.put(
  '/profile',
  validateBody(updateProfileSchema),
  reportAndUserController.updateProfile
);
userRouter.post(
  '/verify-email',
  validateBody(verifyEmailSchema),
  reportAndUserController.verifyEmail
);
userRouter.put(
  '/change-password',
  validateBody(changePasswordSchema),
  reportAndUserController.changePassword
);
userRouter.get('/notifications', reportAndUserController.getNotifications);
userRouter.put(
  '/notifications/:id/read',
  validateObjectId('id'),
  reportAndUserController.readNotification
);

export const reportRouter = Router();
reportRouter.use(authenticate);
reportRouter.get(
  '/export/csv',
  validateQuery(reportExportQuerySchema),
  reportAndUserController.exportCsv
);
reportRouter.get(
  '/export/pdf',
  validateQuery(reportExportQuerySchema),
  reportAndUserController.exportPdf
);
