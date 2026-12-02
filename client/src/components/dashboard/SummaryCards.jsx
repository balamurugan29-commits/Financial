import {
  ArrowDownRight,
  ArrowUpRight,
  Percent,
  PiggyBank,
  Target,
  Wallet,
} from 'lucide-react';
import { formatCurrency } from '../../utils/formatters.js';

export function SummaryCards({ summary, currency }) {
  const cards = [
    {
      label: 'Total Income',
      value: formatCurrency(summary?.totalIncome || 0, currency),
      sub: `This month: ${formatCurrency(summary?.monthlyIncome || 0, currency)}`,
      icon: ArrowUpRight,
      accent: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400',
    },
    {
      label: 'Total Expenses',
      value: formatCurrency(summary?.totalExpenses || 0, currency),
      sub: `This month: ${formatCurrency(summary?.monthlyExpenses || 0, currency)}`,
      icon: ArrowDownRight,
      accent: 'text-red-600 bg-red-50 dark:bg-red-950/60 dark:text-red-400',
    },
    {
      label: 'Current Balance',
      value: formatCurrency(summary?.currentBalance || 0, currency),
      sub: 'All-time net balance',
      icon: Wallet,
      accent: 'text-sky-600 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-400',
    },
    {
      label: 'Total Savings',
      value: formatCurrency(summary?.totalSavings || 0, currency),
      sub: `Monthly net: ${formatCurrency(summary?.monthlySavings || 0, currency)}`,
      icon: PiggyBank,
      accent: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400',
    },
    {
      label: 'Monthly Budget',
      value: formatCurrency(summary?.monthlyBudget || 0, currency),
      sub:
        summary?.monthlyBudget > 0
          ? `${summary.budgetUtilization}% utilized`
          : 'No monthly budget set',
      icon: Target,
      accent: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400',
    },
    {
      label: 'Savings Rate',
      value: `${summary?.savingsRate ?? 0}%`,
      sub: 'Of period income saved',
      icon: Percent,
      accent: 'text-teal-600 bg-teal-50 dark:bg-teal-950/60 dark:text-teal-400',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {card.label}
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {card.value}
                </p>
              </div>
              <div className={`rounded-xl p-2.5 ${card.accent}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{card.sub}</p>
          </div>
        );
      })}
    </div>
  );
}
