import { Router } from 'express';
import * as budgetController from '../controllers/budgetController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import {
  validateBody,
  validateObjectId,
  validateQuery,
} from '../middleware/validateMiddleware.js';
import {
  createBudgetSchema,
  updateBudgetSchema,
} from '../validations/budgetAndUserValidation.js';
import { listBudgetsQuerySchema } from '../validations/queryValidation.js';

const router = Router();

router.use(authenticate);

router.post('/', validateBody(createBudgetSchema), budgetController.createBudget);
router.get('/', validateQuery(listBudgetsQuerySchema), budgetController.getBudgets);
router.put(
  '/:id',
  validateObjectId('id'),
  validateBody(updateBudgetSchema),
  budgetController.updateBudget
);
router.delete('/:id', validateObjectId('id'), budgetController.deleteBudget);

export default router;
