import { Flame, Gauge, TrendingDown, TrendingUp } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters.js';

export function InsightsPanel({ summary, currency }) {
  const change = summary?.spendingChangePercent || 0;
  const utilization = Math.min(100, Math.max(0, summary?.budgetUtilization || 0));
  const rawUtil = summary?.budgetUtilization || 0;
  const savingsRate = Math.min(100, Math.max(0, summary?.savingsRate || 0));

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span>Monthly Spending Comparison</span>
          {change > 0 ? (
            <TrendingUp className="h-4 w-4 text-red-500" />
          ) : (
            <TrendingDown className="h-4 w-4 text-emerald-500" />
          )}
        </div>
        <p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
          {change > 0 ? `+${change}%` : `${change}%`} vs last month
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Previous: {formatCurrency(summary?.previousMonthExpenses || 0, currency)}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span>Budget Utilization</span>
          <Gauge className="h-4 w-4 text-amber-500" />
        </div>
        <p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">{rawUtil}%</p>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all ${
              rawUtil >= 100
                ? 'bg-red-500'
                : rawUtil >= 90
                  ? 'bg-orange-500'
                  : rawUtil >= 70
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
            }`}
            style={{ width: `${utilization}%` }}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span>Highest Spending Category</span>
          <Flame className="h-4 w-4 text-rose-500" />
        </div>
        {summary?.highestSpendingCategory ? (
          <>
            <p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
              {summary.highestSpendingCategory.category}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {formatCurrency(summary.highestSpendingCategory.amount, currency)} (
              {summary.highestSpendingCategory.percentage}% of monthly spend)
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            No expenses this month
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span>Savings Progress</span>
          <span className="text-emerald-600 dark:text-emerald-400">
            {summary?.savingsRate ?? 0}%
          </span>
        </div>
        <p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
          {formatCurrency(summary?.monthlySavings || 0, currency)}
        </p>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all"
            style={{ width: `${savingsRate}%` }}
          />
        </div>
      </div>
    </div>
  );
}
