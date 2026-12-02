import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { BUDGET_CATEGORIES, MONTH_OPTIONS } from '../../utils/constants.js';
import { budgetSchema } from '../../validations/schemas.js';
import { Modal } from '../common/Modal.jsx';

export function BudgetModal({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  defaultMonth,
  defaultYear,
  submitting = false,
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(budgetSchema),
    defaultValues: {
      category: initialData?.category || 'Food',
      limit: initialData?.limit ? String(initialData.limit) : '',
      month: initialData?.month || defaultMonth,
      year: initialData?.year || defaultYear,
    },
  });

  useEffect(() => {
    if (isOpen) {
      reset({
        category: initialData?.category || 'Food',
        limit: initialData?.limit ? String(initialData.limit) : '',
        month: initialData?.month || defaultMonth,
        year: initialData?.year || defaultYear,
      });
    }
  }, [isOpen, initialData, defaultMonth, defaultYear, reset]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? 'Edit Budget' : 'Create Monthly Budget'}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label
            htmlFor="budget-category"
            className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Category
          </label>
          <select
            id="budget-category"
            {...register('category')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {BUDGET_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'Overall' ? 'Overall Monthly Budget' : cat}
              </option>
            ))}
          </select>
          {errors.category && (
            <p className="mt-1 text-xs text-red-500">{errors.category.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="budget-limit"
            className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Spending Limit
          </label>
          <input
            id="budget-limit"
            type="text"
            inputMode="decimal"
            placeholder="e.g., 8000"
            {...register('limit')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          {errors.limit && (
            <p className="mt-1 text-xs text-red-500">{errors.limit.message}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="budget-month"
              className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Month
            </label>
            <select
              id="budget-month"
              {...register('month')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="budget-year"
              className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Year
            </label>
            <input
              id="budget-year"
              type="number"
              {...register('year')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {errors.year && (
              <p className="mt-1 text-xs text-red-500">{errors.year.message}</p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting ? 'Saving...' : initialData ? 'Update Budget' : 'Create Budget'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
