import { Router } from 'express';
import * as analyticsController from '../controllers/analyticsController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/summary', analyticsController.getSummary);
router.get('/recent-transactions', analyticsController.getRecentTransactions);
router.get('/charts', analyticsController.getCharts);

export default router;
