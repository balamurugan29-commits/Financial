import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CardSkeleton } from '../components/common/LoadingSkeleton.jsx';
import { TransactionForm } from '../components/transactions/TransactionForm.jsx';
import { getApiErrorMessage } from '../services/api.js';
import { transactionApi } from '../services/financeApi.js';

export function TransactionFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [initialData, setInitialData] = useState(null);
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    transactionApi
      .getById(id)
      .then((tx) => {
        if (active) setInitialData(tx);
      })
      .catch((err) => {
        toast.error(getApiErrorMessage(err, 'Transaction not found'));
        navigate('/transactions');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, isEdit, navigate]);

  async function handleSubmit(values) {
    setSubmitting(true);
    try {
      if (isEdit) {
        await transactionApi.update(id, values);
        toast.success('Transaction updated');
      } else {
        const idempotencyKey =
          globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
        await transactionApi.create(values, idempotencyKey);
        toast.success('Transaction created');
      }
      navigate('/transactions');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save transaction'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          to="/transactions"
          className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEdit ? 'Edit Transaction' : 'New Transaction'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEdit
              ? 'Update amount, category, or transaction details'
              : 'Record a new income or expense entry'}
          </p>
        </div>
      </div>

      {loading ? (
        <CardSkeleton count={1} />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <TransactionForm
            initialData={initialData}
            onSubmit={handleSubmit}
            onCancel={() => navigate('/transactions')}
            submitting={submitting}
            submitLabel={isEdit ? 'Update Transaction' : 'Create Transaction'}
          />
        </div>
      )}
    </div>
  );
}
