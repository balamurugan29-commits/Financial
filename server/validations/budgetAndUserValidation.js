import { z } from 'zod';
import { BUDGET_CATEGORIES, CURRENCIES, DATE_FORMATS, THEMES } from '../utils/constants.js';

const limitField = z
  .union([z.number(), z.string()])
  .transform((val) => (typeof val === 'string' ? val.trim() : val))
  .refine(
    (val) => {
      if (typeof val === 'number') return Number.isFinite(val) && val > 0;
      return /^\d+(\.\d{1,2})?$/.test(val) && Number(val) > 0;
    },
    { message: 'Budget limit must be a positive number with up to 2 decimal places' }
  )
  .transform((val) => Number(val));

export const createBudgetSchema = z.object({
  category: z.enum(BUDGET_CATEGORIES, { message: 'Invalid budget category' }),
  limit: limitField,
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

export const updateBudgetSchema = z
  .object({
    category: z.enum(BUDGET_CATEGORIES).optional(),
    limit: limitField.optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2000).max(2100).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    email: z.string().trim().max(120).email('Please provide a valid email').toLowerCase().optional(),
    currentPassword: z.string().max(128).optional(),
    currency: z.enum(Object.keys(CURRENCIES)).optional(),
    dateFormat: z.enum(DATE_FORMATS).optional(),
    theme: z.enum(THEMES).optional(),
    notifications: z
      .object({
        budgetAlerts: z.boolean().optional(),
        weeklySummary: z.boolean().optional(),
        emailNotifications: z.boolean().optional(),
      })
      .optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one profile setting must be provided',
  });

export const verifyEmailSchema = z.object({
  token: z.string().min(6, 'Verification token is required').max(256),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(128),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128)
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/\d/, 'Password must contain at least one number'),
    confirmPassword: z.string().max(128),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
