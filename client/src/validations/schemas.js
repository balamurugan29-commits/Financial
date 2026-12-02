import { z } from 'zod';
import {
  BUDGET_CATEGORIES,
  CURRENCIES,
  DATE_FORMATS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
} from '../utils/constants.js';

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(80),
    email: z.string().trim().email('Please enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Password must include at least one letter')
      .regex(/\d/, 'Password must include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10, 'Reset token is required'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Password must include at least one letter')
      .regex(/\d/, 'Password must include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const transactionSchema = z
  .object({
    type: z.enum(['income', 'expense']),
    amount: z
      .string()
      .trim()
      .refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0, {
        message: 'Enter a valid positive amount (up to 2 decimals)',
      }),
    category: z.string().min(1, 'Category is required'),
    description: z.string().trim().min(1, 'Description is required').max(200),
    date: z.string().min(1, 'Date is required'),
    paymentMethod: z.enum(PAYMENT_METHODS),
    notes: z.string().trim().max(500).optional().default(''),
  })
  .superRefine((data, ctx) => {
    const valid = data.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!valid.includes(data.category)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Select a valid ${data.type} category`,
        path: ['category'],
      });
    }
  });

export const budgetSchema = z.object({
  category: z.enum(BUDGET_CATEGORIES),
  limit: z
    .string()
    .trim()
    .refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0, {
      message: 'Enter a valid positive budget limit',
    }),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please enter a valid email address'),
});

export const settingsSchema = z.object({
  currency: z.enum(Object.keys(CURRENCIES)),
  dateFormat: z.enum(DATE_FORMATS),
  theme: z.enum(['light', 'dark', 'system']),
  notifications: z.object({
    budgetAlerts: z.boolean(),
    weeklySummary: z.boolean(),
    emailNotifications: z.boolean(),
  }),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Must include at least one letter')
      .regex(/\d/, 'Must include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
