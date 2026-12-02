import { Router } from 'express';
import * as budgetController from '../controllers/budgetController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  createBudgetSchema,
  updateBudgetSchema,
} from '../validations/budgetAndUserValidation.js';

const router = Router();

router.use(authenticate);

router.post('/', validateBody(createBudgetSchema), budgetController.createBudget);
router.get('/', budgetController.getBudgets);
router.put('/:id', validateBody(updateBudgetSchema), budgetController.updateBudget);
router.delete('/:id', budgetController.deleteBudget);

export default router;
