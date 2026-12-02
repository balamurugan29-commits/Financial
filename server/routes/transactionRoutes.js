import { Router } from 'express';
import * as transactionController from '../controllers/transactionController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import {
  validateBody,
  validateObjectId,
  validateQuery,
} from '../middleware/validateMiddleware.js';
import { listTransactionsQuerySchema } from '../validations/queryValidation.js';
import {
  createTransactionSchema,
  updateTransactionSchema,
} from '../validations/transactionValidation.js';

const router = Router();

router.use(authenticate);

router.post('/', validateBody(createTransactionSchema), transactionController.createTransaction);
router.get('/', validateQuery(listTransactionsQuerySchema), transactionController.getTransactions);
router.get('/:id', validateObjectId('id'), transactionController.getTransactionById);
router.put(
  '/:id',
  validateObjectId('id'),
  validateBody(updateTransactionSchema),
  transactionController.updateTransaction
);
router.delete('/:id', validateObjectId('id'), transactionController.deleteTransaction);

export default router;
