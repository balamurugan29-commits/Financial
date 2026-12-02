import { PiggyBank, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BudgetCard } from '../components/budgets/BudgetCard.jsx';
import { BudgetModal } from '../components/budgets/BudgetModal.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { CardSkeleton } from '../components/common/LoadingSkeleton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getApiErrorMessage } from '../services/api.js';
import { budgetApi } from '../services/financeApi.js';
import { MONTH_OPTIONS } from '../utils/constants.js';

export function BudgetsPage() {
  const { user } = useAuth();
  const currency = user?.currency || 'INR';

  const now = new Date();
  const [month, setMonth] = useState(now.getUTCMonth() + 1);
  const [year, setYear] = useState(now.getUTCFullYear());
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [deletingBudget, setDeletingBudget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchBudgets = useCallback(async () => {
    setLoading(true);
    try {
      const list = await budgetApi.list({ month, year });
      setBudgets(list);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load budgets'));
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    fetchBudgets();
  }, [fetchBudgets]);

  async function handleSaveBudget(values) {
    setSubmitting(true);
    try {
      if (editingBudget) {
        await budgetApi.update(editingBudget.id, values);
        toast.success('Budget updated');
      } else {
        await budgetApi.create(values);
        toast.success('Budget created');
      }
      setModalOpen(false);
      setEditingBudget(null);
      await fetchBudgets();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save budget'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteBudget() {
    if (!deletingBudget) return;
    setSubmitting(true);
    try {
      await budgetApi.remove(deletingBudget.id);
      toast.success('Budget deleted');
      setDeletingBudget(null);
      await fetchBudgets();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete budget'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Monthly & Category Budgets
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track spending limits with automatic 70%, 90%, and 100% alert thresholds
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            aria-label="Select budget month"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <input
            type="number"
            value={year}
            min={2000}
            max={2100}
            onChange={(e) => setYear(Number(e.target.value))}
            aria-label="Select budget year"
            className="w-24 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />

          <button
            type="button"
            onClick={() => {
              setEditingBudget(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" /> Create Budget
          </button>
        </div>
      </div>

      {loading ? (
        <CardSkeleton count={3} />
      ) : budgets.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="No budgets for this period"
          description="Set an overall monthly budget or category-specific spending limits."
          action={
            <button
              type="button"
              onClick={() => {
                setEditingBudget(null);
                setModalOpen(true);
              }}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Create First Budget
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {budgets.map((budget) => (
            <BudgetCard
              key={budget.id}
              budget={budget}
              currency={currency}
              onEdit={(b) => {
                setEditingBudget(b);
                setModalOpen(true);
              }}
              onDelete={(b) => setDeletingBudget(b)}
            />
          ))}
        </div>
      )}

      <BudgetModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingBudget(null);
        }}
        onSubmit={handleSaveBudget}
        initialData={editingBudget}
        defaultMonth={month}
        defaultYear={year}
        submitting={submitting}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingBudget)}
        onClose={() => setDeletingBudget(null)}
        onConfirm={handleDeleteBudget}
        loading={submitting}
        title="Delete Budget"
        message={
          deletingBudget
            ? `Are you sure you want to delete the ${deletingBudget.category} budget for ${deletingBudget.month}/${deletingBudget.year}?`
            : ''
        }
      />
    </div>
  );
}
