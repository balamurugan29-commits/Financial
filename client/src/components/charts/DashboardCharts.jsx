import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_COLORS } from '../../utils/constants.js';
import { formatCompactCurrency, formatCurrency } from '../../utils/formatters.js';

function ChartCard({ title, subtitle, children }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
        {subtitle && (
          <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        )}
      </div>
      <div className="h-72 w-full">{children}</div>
    </div>
  );
}

function NoChartData({ message }) {
  return (
    <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
      {message}
    </div>
  );
}

export function DashboardCharts({ charts, currency }) {
  const expenseByCategory = charts?.expenseByCategory || [];
  const monthlyIncomeVsExpense = charts?.monthlyIncomeVsExpense || [];
  const balanceTrend = charts?.balanceTrend || [];
  const financialGrowth = charts?.financialGrowth || [];

  const moneyFormatter = (value) => formatCurrency(value, currency);
  const compactFormatter = (value) => formatCompactCurrency(value, currency);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Pie Chart: Expense by category */}
      <ChartCard
        title="Expense by Category"
        subtitle="Distribution of your recorded expenses"
      >
        {expenseByCategory.length === 0 ? (
          <NoChartData message="Add expense transactions to visualize category breakdown" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={expenseByCategory}
                dataKey="amount"
                nameKey="category"
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={95}
                paddingAngle={3}
              >
                {expenseByCategory.map((entry, idx) => (
                  <Cell
                    key={entry.category}
                    fill={CHART_COLORS[idx % CHART_COLORS.length]}
                  />
                ))}
              </Pie>
              <Tooltip formatter={moneyFormatter} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      {/* Bar Chart: Monthly income vs expenses */}
      <ChartCard
        title="Monthly Income vs Expenses"
        subtitle="6-month cash flow comparison"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={monthlyIncomeVsExpense}>
            <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
            <XAxis dataKey="label" tick={{ fontSize: 12 }} />
            <YAxis tickFormatter={compactFormatter} tick={{ fontSize: 12 }} width={70} />
            <Tooltip formatter={moneyFormatter} />
            <Legend />
            <Bar dataKey="income" name="Income" fill="#10B981" radius={[6, 6, 0, 0]} />
            <Bar dataKey="expenses" name="Expenses" fill="#EF4444" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Line Chart: Balance trends */}
      <ChartCard title="Balance Trends" subtitle="Running net balance trajectory">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={balanceTrend}>
            <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
            <XAxis dataKey="label" tick={{ fontSize: 12 }} />
            <YAxis tickFormatter={compactFormatter} tick={{ fontSize: 12 }} width={70} />
            <Tooltip formatter={moneyFormatter} />
            <Legend />
            <Line
              type="monotone"
              dataKey="balance"
              name="Running Balance"
              stroke="#0EA5E9"
              strokeWidth={3}
              dot={{ r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Area Chart: Financial growth */}
      <ChartCard
        title="Financial Growth"
        subtitle="Cumulative income vs expenses & net growth"
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={financialGrowth}>
            <defs>
              <linearGradient id="netWorthGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="cumIncomeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366F1" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
            <XAxis dataKey="label" tick={{ fontSize: 12 }} />
            <YAxis tickFormatter={compactFormatter} tick={{ fontSize: 12 }} width={70} />
            <Tooltip formatter={moneyFormatter} />
            <Legend />
            <Area
              type="monotone"
              dataKey="cumulativeIncome"
              name="Cumulative Income"
              stroke="#6366F1"
              fill="url(#cumIncomeGrad)"
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="netWorth"
              name="Net Growth"
              stroke="#10B981"
              fill="url(#netWorthGrad)"
              strokeWidth={2.5}
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}
