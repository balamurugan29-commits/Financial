import { AlertTriangle, CheckCircle2, Edit3, Trash2 } from 'lucide-react';
import { MONTH_OPTIONS } from '../../utils/constants.js';
import { formatCurrency } from '../../utils/formatters.js';

export function BudgetCard({ budget, currency, onEdit, onDelete }) {
  const monthName =
    MONTH_OPTIONS.find((m) => m.value === budget.month)?.label || budget.month;

  const barWidth = Math.min(100, Math.max(0, budget.utilization));

  const statusConfig = {
    exceeded: {
      label: 'Budget Exceeded',
      badgeClass: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
      barClass: 'bg-red-500',
      icon: AlertTriangle,
    },
    high_warning: {
      label: 'High Warning (90%+)',
      badgeClass: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
      barClass: 'bg-orange-500',
      icon: AlertTriangle,
    },
    warning: {
      label: 'Warning (70%+)',
      badgeClass: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      barClass: 'bg-amber-500',
      icon: AlertTriangle,
    },
    normal: {
      label: 'On Track',
      badgeClass:
        'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      barClass: 'bg-emerald-500',
      icon: CheckCircle2,
    },
  };

  const status = statusConfig[budget.alertLevel] || statusConfig.normal;
  const StatusIcon = status.icon;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {monthName} {budget.year}
          </span>
          <h3 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
            {budget.category}
          </h3>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(budget)}
            aria-label={`Edit ${budget.category} budget`}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Edit3 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(budget)}
            aria-label={`Delete ${budget.category} budget`}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.badgeClass}`}
        >
          <StatusIcon className="h-3.5 w-3.5" />
          {status.label}
        </span>
        <span className="text-sm font-bold text-slate-900 dark:text-white">
          {budget.utilization}%
        </span>
      </div>

      <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-300 ${status.barClass}`}
          style={{ width: `${barWidth}%` }}
        />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
        <div>
          <p className="text-slate-500 dark:text-slate-400">Budget</p>
          <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
            {formatCurrency(budget.limit, currency)}
          </p>
        </div>
        <div>
          <p className="text-slate-500 dark:text-slate-400">Spent</p>
          <p className="mt-0.5 font-semibold text-red-600 dark:text-red-400">
            {formatCurrency(budget.spent, currency)}
          </p>
        </div>
        <div>
          <p className="text-slate-500 dark:text-slate-400">Remaining</p>
          <p
            className={`mt-0.5 font-semibold ${
              budget.remaining < 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {formatCurrency(budget.remaining, currency)}
          </p>
        </div>
      </div>
    </div>
  );
}
