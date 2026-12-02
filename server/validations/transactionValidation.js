import { z } from 'zod';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
} from '../utils/constants.js';

const amountField = z
  .union([z.number(), z.string()])
  .transform((val) => (typeof val === 'string' ? val.trim() : val))
  .refine(
    (val) => {
      if (typeof val === 'number') return Number.isFinite(val) && val > 0 && val <= 1e9;
      return /^\d+(\.\d{1,2})?$/.test(val) && Number(val) > 0 && Number(val) <= 1e9;
    },
    { message: 'Amount must be a positive number up to 1,000,000,000 with at most 2 decimals' }
  )
  .transform((val) => Number(val));

export const createTransactionSchema = z
  .object({
    type: z.enum(['income', 'expense'], {
      message: 'Transaction type must be income or expense',
    }),
    amount: amountField,
    category: z.string().trim().min(1, 'Category is required').max(60),
    description: z
      .string()
      .trim()
      .min(1, 'Description is required')
      .max(200, 'Description cannot exceed 200 characters'),
    date: z
      .union([z.string().max(40), z.date()])
      .refine((val) => !Number.isNaN(new Date(val).getTime()), {
        message: 'Valid transaction date is required',
      })
      .transform((val) => new Date(val)),
    paymentMethod: z.enum(PAYMENT_METHODS).optional().default('Card'),
    notes: z.string().trim().max(500, 'Notes cannot exceed 500 characters').optional().default(''),
  })
  .superRefine((data, ctx) => {
    const validCategories =
      data.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!validCategories.includes(data.category)) {
      ctx.addIssue({
        code: 'custom',
        message: `Category "${data.category}" is invalid for ${data.type} transactions`,
        path: ['category'],
      });
    }
  });

export const updateTransactionSchema = z
  .object({
    type: z.enum(['income', 'expense']).optional(),
    amount: amountField.optional(),
    category: z.string().trim().min(1).max(60).optional(),
    description: z.string().trim().min(1).max(200).optional(),
    date: z
      .union([z.string().max(40), z.date()])
      .refine((val) => !Number.isNaN(new Date(val).getTime()), {
        message: 'Valid transaction date is required',
      })
      .transform((val) => new Date(val))
      .optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided for update',
  });
