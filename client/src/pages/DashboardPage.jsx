import { Plus, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { DashboardCharts } from '../components/charts/DashboardCharts.jsx';
import { CardSkeleton, ChartSkeleton, TableSkeleton } from '../components/common/LoadingSkeleton.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { InsightsPanel } from '../components/dashboard/InsightsPanel.jsx';
import { RecentTransactions } from '../components/dashboard/RecentTransactions.jsx';
import { SummaryCards } from '../components/dashboard/SummaryCards.jsx';
import { TransactionForm } from '../components/transactions/TransactionForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getApiErrorMessage } from '../services/api.js';
import { dashboardApi, transactionApi } from '../services/financeApi.js';

export function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [recent, setRecent] = useState([]);
  const [charts, setCharts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const currency = user?.currency || 'INR';
  const dateFormat = user?.dateFormat || 'DD/MM/YYYY';

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const dateParams = {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      };
      const [summaryRes, recentRes, chartsRes] = await Promise.all([
        dashboardApi.summary(dateParams),
        dashboardApi.recent(6),
        dashboardApi.charts({ months: 6, ...dateParams }),
      ]);
      setSummary(summaryRes);
      setRecent(recentRes);
      setCharts(chartsRes);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard data'));
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleQuickAdd(values) {
    setSubmitting(true);
    try {
      const idempotencyKey =
        globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
      await transactionApi.create(values, idempotencyKey);
      toast.success('Transaction added');
      setQuickAddOpen(false);
      await loadDashboard();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to add transaction'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Welcome back, {user?.name?.split(' ')[0]}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time snapshot of your income, expenses, budgets, and savings
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Dashboard start date"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="Dashboard end date"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          />
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 sm:text-sm"
          >
            <Plus className="h-4 w-4" /> Quick Add
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <>
          <CardSkeleton count={6} />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ChartSkeleton />
            <ChartSkeleton />
          </div>
          <TableSkeleton rows={5} />
        </>
      ) : (
        <>
          <SummaryCards summary={summary} currency={currency} />
          <InsightsPanel summary={summary} currency={currency} />
          <DashboardCharts charts={charts} currency={currency} />
          <RecentTransactions
            transactions={recent}
            currency={currency}
            dateFormat={dateFormat}
          />
        </>
      )}

      <Modal
        isOpen={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        title="Quick Add Transaction"
      >
        <TransactionForm
          onSubmit={handleQuickAdd}
          onCancel={() => setQuickAddOpen(false)}
          submitting={submitting}
          submitLabel="Add Transaction"
        />
      </Modal>
    </div>
  );
}
