import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
} from '../../utils/constants.js';
import { toInputDate } from '../../utils/formatters.js';
import { transactionSchema } from '../../validations/schemas.js';

export function TransactionForm({
  initialData = null,
  onSubmit,
  onCancel,
  submitting = false,
  submitLabel = 'Save Transaction',
}) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: initialData?.type || 'expense',
      amount: initialData?.amount ? String(initialData.amount) : '',
      category: initialData?.category || 'Food',
      description: initialData?.description || '',
      date: toInputDate(initialData?.date),
      paymentMethod: initialData?.paymentMethod || 'Card',
      notes: initialData?.notes || '',
    },
  });

  useEffect(() => {
    if (initialData) {
      reset({
        type: initialData.type,
        amount: String(initialData.amount),
        category: initialData.category,
        description: initialData.description,
        date: toInputDate(initialData.date),
        paymentMethod: initialData.paymentMethod || 'Card',
        notes: initialData.notes || '',
      });
    }
  }, [initialData, reset]);

  const txType = watch('type');
  const categories = txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  function handleTypeSwitch(nextType) {
    setValue('type', nextType, { shouldValidate: true });
    const nextCats = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    setValue('category', nextCats[0], { shouldValidate: true });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Transaction Type
        </label>
        <div className="grid grid-cols-2 gap-3">
          {['expense', 'income'].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => handleTypeSwitch(option)}
              className={`rounded-xl border px-4 py-2.5 text-sm font-semibold capitalize transition ${
                txType === option
                  ? option === 'income'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-red-500 bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="tx-amount"
            className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Amount
          </label>
          <input
            id="tx-amount"
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            {...register('amount')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          {errors.amount && (
            <p className="mt-1 text-xs text-red-500">{errors.amount.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="tx-category"
            className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Category
          </label>
          <select
            id="tx-category"
            {...register('category')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          {errors.category && (
            <p className="mt-1 text-xs text-red-500">{errors.category.message}</p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="tx-description"
          className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Description
        </label>
        <input
          id="tx-description"
          type="text"
          placeholder="e.g., Monthly groceries or Client invoice"
          {...register('description')}
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        {errors.description && (
          <p className="mt-1 text-xs text-red-500">{errors.description.message}</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="tx-date"
            className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Transaction Date
          </label>
          <input
            id="tx-date"
            type="date"
            {...register('date')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          {errors.date && (
            <p className="mt-1 text-xs text-red-500">{errors.date.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="tx-payment"
            className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Payment Method
          </label>
          <select
            id="tx-payment"
            {...register('paymentMethod')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label
          htmlFor="tx-notes"
          className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Notes (Optional)
        </label>
        <textarea
          id="tx-notes"
          rows={3}
          placeholder="Additional context or receipt reference..."
          {...register('notes')}
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        {errors.notes && (
          <p className="mt-1 text-xs text-red-500">{errors.notes.message}</p>
        )}
      </div>

      <div className="flex justify-end gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
        >
          {submitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
