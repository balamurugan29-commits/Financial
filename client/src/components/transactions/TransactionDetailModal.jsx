import { formatCurrency, formatDate } from '../../utils/formatters.js';
import { Modal } from '../common/Modal.jsx';

export function TransactionDetailModal({
  transaction,
  isOpen,
  onClose,
  currency,
  dateFormat,
}) {
  if (!transaction) return null;
  const isIncome = transaction.type === 'income';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Transaction Details">
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {transaction.type}
            </p>
            <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
              {transaction.description}
            </p>
          </div>
          <p
            className={`text-2xl font-bold ${
              isIncome
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {isIncome ? '+' : '-'}
            {formatCurrency(transaction.amount, currency)}
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs font-medium text-slate-500">Category</dt>
            <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">
              {transaction.category}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Date</dt>
            <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">
              {formatDate(transaction.date, dateFormat)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Payment Method</dt>
            <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">
              {transaction.paymentMethod || 'Card'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Recorded</dt>
            <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">
              {formatDate(transaction.createdAt, dateFormat)}
            </dd>
          </div>
        </dl>

        <div>
          <p className="text-xs font-medium text-slate-500">Notes</p>
          <p className="mt-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
            {transaction.notes || 'No additional notes.'}
          </p>
        </div>
      </div>
    </Modal>
  );
}
