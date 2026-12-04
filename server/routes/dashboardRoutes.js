import { Router } from 'express';
import * as analyticsController from '../controllers/analyticsController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateQuery } from '../middleware/validateMiddleware.js';
import {
  chartsQuerySchema,
  dashboardSummaryQuerySchema,
  recentTransactionsQuerySchema,
} from '../validations/queryValidation.js';

const router = Router();

router.use(authenticate);

router.get('/summary', validateQuery(dashboardSummaryQuerySchema), analyticsController.getSummary);
router.get(
  '/recent-transactions',
  validateQuery(recentTransactionsQuerySchema),
  analyticsController.getRecentTransactions
);
router.get('/charts', validateQuery(chartsQuerySchema), analyticsController.getCharts);

export default router;
