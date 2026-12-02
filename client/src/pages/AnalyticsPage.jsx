import { BarChart3 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { CardSkeleton, ChartSkeleton } from '../components/common/LoadingSkeleton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getApiErrorMessage } from '../services/api.js';
import { analyticsApi } from '../services/financeApi.js';
import { CHART_COLORS } from '../utils/constants.js';
import { formatCompactCurrency, formatCurrency } from '../utils/formatters.js';

const GRANULARITIES = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

export function AnalyticsPage() {
  const { user } = useAuth();
  const currency = user?.currency || 'INR';

  const [granularity, setGranularity] = useState('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const data = await analyticsApi.overview({
        granularity,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setOverview(data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load analytics'));
    } finally {
      setLoading(false);
    }
  }, [granularity, startDate, endDate]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const moneyFmt = (v) => formatCurrency(v, currency);
  const compactFmt = (v) => formatCompactCurrency(v, currency);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Financial Analytics
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Analyze spending patterns, savings velocity, and category distributions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            {GRANULARITIES.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGranularity(g.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  granularity === g.id
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Analytics start date"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="Analytics end date"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
      </div>

      {loading ? (
        <>
          <CardSkeleton count={3} />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ChartSkeleton />
            <ChartSkeleton />
          </div>
        </>
      ) : !overview || overview.transactionCount === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No data for selected range"
          description="Try widening your date filter or record transactions to unlock analytics."
        />
      ) : (
        <>
          {/* Summary KPI strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold text-slate-500">Period Income</p>
              <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
                {formatCurrency(overview.summary.totalIncome, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold text-slate-500">Period Expenses</p>
              <p className="mt-1 text-xl font-bold text-red-600 dark:text-red-400">
                {formatCurrency(overview.summary.totalExpenses, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold text-slate-500">Net Savings</p>
              <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                {formatCurrency(overview.summary.netSavings, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold text-slate-500">Savings Rate</p>
              <p className="mt-1 text-xl font-bold text-sky-600 dark:text-sky-400">
                {overview.summary.savingsRate}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Income vs Expense Comparison */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
                Income vs Expense ({granularity})
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.spendingSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={compactFmt} tick={{ fontSize: 11 }} width={70} />
                    <Tooltip formatter={moneyFmt} />
                    <Legend />
                    <Bar dataKey="income" name="Income" fill="#10B981" radius={[5, 5, 0, 0]} />
                    <Bar
                      dataKey="expenses"
                      name="Expenses"
                      fill="#EF4444"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Savings Trends */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
                Savings Trends
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overview.spendingSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={compactFmt} tick={{ fontSize: 11 }} width={70} />
                    <Tooltip formatter={moneyFmt} />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="savings"
                      name="Net Savings"
                      stroke="#0EA5E9"
                      fill="#0EA5E9"
                      fillOpacity={0.2}
                      strokeWidth={2.5}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Category Breakdown Pie */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
                Category-wise Expense Breakdown
              </h3>
              {overview.topCategories.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  No expenses in selected range.
                </p>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={overview.topCategories}
                        dataKey="amount"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        outerRadius={95}
                      >
                        {overview.topCategories.map((c, idx) => (
                          <Cell
                            key={c.category}
                            fill={CHART_COLORS[idx % CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip formatter={moneyFmt} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Top Spending Categories List */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
                Top Spending Categories
              </h3>
              {overview.topCategories.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  No expenses recorded.
                </p>
              ) : (
                <div className="space-y-3">
                  {overview.topCategories.map((cat, idx) => (
                    <div key={cat.category} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {cat.category}{' '}
                          <span className="text-xs font-normal text-slate-500">
                            ({cat.count} tx)
                          </span>
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatCurrency(cat.amount, currency)} ({cat.percentage}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, cat.percentage)}%`,
                            backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Period Financial Report Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Period Financial Breakdown
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Period</th>
                    <th className="px-5 py-3 text-right">Income</th>
                    <th className="px-5 py-3 text-right">Expenses</th>
                    <th className="px-5 py-3 text-right">Net Savings</th>
                    <th className="px-5 py-3 text-right">Savings Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {overview.spendingSeries.map((row) => (
                    <tr key={row.period}>
                      <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                        {row.period}
                      </td>
                      <td className="px-5 py-3 text-right text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(row.income, currency)}
                      </td>
                      <td className="px-5 py-3 text-right text-red-600 dark:text-red-400">
                        {formatCurrency(row.expenses, currency)}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(row.savings, currency)}
                      </td>
                      <td className="px-5 py-3 text-right text-slate-600 dark:text-slate-300">
                        {row.savingsRate}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
