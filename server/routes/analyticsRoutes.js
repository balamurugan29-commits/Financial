import { Router } from 'express';
import * as analyticsController from '../controllers/analyticsController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/overview', analyticsController.getAnalyticsOverview);
router.get('/category-breakdown', analyticsController.getCategoryBreakdown);
router.get('/monthly-trends', analyticsController.getMonthlyTrends);

export default router;
