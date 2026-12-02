import { Router } from 'express';
import * as analyticsController from '../controllers/analyticsController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateQuery } from '../middleware/validateMiddleware.js';
import {
  analyticsOverviewQuerySchema,
  categoryBreakdownQuerySchema,
  monthlyTrendsQuerySchema,
} from '../validations/queryValidation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/overview',
  validateQuery(analyticsOverviewQuerySchema),
  analyticsController.getAnalyticsOverview
);
router.get(
  '/category-breakdown',
  validateQuery(categoryBreakdownQuerySchema),
  analyticsController.getCategoryBreakdown
);
router.get(
  '/monthly-trends',
  validateQuery(monthlyTrendsQuerySchema),
  analyticsController.getMonthlyTrends
);

export default router;
