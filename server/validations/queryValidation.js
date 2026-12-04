import { z } from 'zod';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../utils/constants.js';

const ALL_CATEGORIES = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];

const dateString = z
  .string()
  .trim()
  .max(40)
  .refine((v) => !Number.isNaN(new Date(v).getTime()), {
    message: 'Invalid date parameter',
  });

export const listTransactionsQuerySchema = z.object({
  search: z.string().trim().max(100, 'Search query too long').optional(),
  type: z.enum(['all', 'income', 'expense']).optional(),
  category: z.enum(['all', ...ALL_CATEGORIES]).optional(),
  startDate: dateString.optional(),
  endDate: dateString.optional(),
  sortBy: z.enum(['date', 'amount']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().min(1).max(10000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const listBudgetsQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  all: z.enum(['true', 'false']).optional(),
});

export const dashboardSummaryQuerySchema = z.object({
  startDate: dateString.optional(),
  endDate: dateString.optional(),
});

export const recentTransactionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).optional(),
});

export const chartsQuerySchema = z.object({
  months: z.coerce.number().int().min(3).max(24).optional(),
  startDate: dateString.optional(),
  endDate: dateString.optional(),
});

export const analyticsOverviewQuerySchema = z.object({
  startDate: dateString.optional(),
  endDate: dateString.optional(),
  granularity: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
});

export const categoryBreakdownQuerySchema = z.object({
  startDate: dateString.optional(),
  endDate: dateString.optional(),
  type: z.enum(['income', 'expense']).optional(),
});

export const monthlyTrendsQuerySchema = z.object({
  startDate: dateString.optional(),
  endDate: dateString.optional(),
  months: z.coerce.number().int().min(1).max(36).optional(),
});

export const reportExportQuerySchema = z.object({
  startDate: dateString.optional(),
  endDate: dateString.optional(),
  type: z.enum(['all', 'income', 'expense']).optional(),
  category: z.enum(['all', ...ALL_CATEGORIES]).optional(),
});
