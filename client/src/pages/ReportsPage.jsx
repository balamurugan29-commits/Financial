import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { TableSkeleton } from '../components/common/LoadingSkeleton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getApiErrorMessage } from '../services/api.js';
import { analyticsApi, reportApi, transactionApi } from '../services/financeApi.js';
import { formatCurrency, formatDate } from '../utils/formatters.js';

function triggerDownload(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export function ReportsPage() {
  const { user } = useAuth();
  const currency = user?.currency || 'INR';
  const dateFormat = user?.dateFormat || 'DD/MM/YYYY';

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [type, setType] = useState('all');
  const [preview, setPreview] = useState({ summary: null, transactions: [] });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');

  const loadPreview = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      };
      const [overview, txList] = await Promise.all([
        analyticsApi.overview(params),
        transactionApi.list({
          ...params,
          type: type !== 'all' ? type : undefined,
          limit: 20,
        }),
      ]);
      setPreview({
        summary: overview.summary,
        transactions: txList.transactions,
      });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load report preview'));
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, type]);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  async function handleExport(format) {
    setExporting(format);
    try {
      const params = {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        type: type !== 'all' ? type : undefined,
      };
      const dateStamp = new Date().toISOString().split('T')[0];
      if (format === 'csv') {
        const blob = await reportApi.exportCsv(params);
        triggerDownload(blob, `finpulse-report-${dateStamp}.csv`);
        toast.success('CSV report downloaded');
      } else {
        const blob = await reportApi.exportPdf(params);
        triggerDownload(blob, `finpulse-report-${dateStamp}.pdf`);
        toast.success('PDF financial report downloaded');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, `Failed to export ${format.toUpperCase()}`));
    } finally {
      setExporting('');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Financial Reports & Export
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Select a custom date range to preview and export CSV or PDF financial statements
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            {exporting === 'csv' ? 'Exporting CSV...' : 'Export CSV'}
          </button>
          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
          >
            <FileText className="h-4 w-4" />
            {exporting === 'pdf' ? 'Generating PDF...' : 'Export PDF Report'}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-500">
            Start Date
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-500">
            End Date
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-500">
            Transaction Type
          </label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">All (Income & Expenses)</option>
            <option value="income">Income Only</option>
            <option value="expense">Expenses Only</option>
          </select>
        </div>
      </div>

      {/* Summary Preview */}
      {preview.summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-semibold text-slate-500">Income Summary</p>
            <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatCurrency(preview.summary.totalIncome, currency)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-semibold text-slate-500">Expense Summary</p>
            <p className="mt-1 text-xl font-bold text-red-600 dark:text-red-400">
              {formatCurrency(preview.summary.totalExpenses, currency)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-semibold text-slate-500">Net Balance</p>
            <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              {formatCurrency(preview.summary.netSavings, currency)}
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : preview.transactions.length === 0 ? (
        <EmptyState
          icon={Download}
          title="No transactions in selected date range"
          description="Adjust the date filters above to include transactions in your exported report."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Report Preview (showing latest 20 matching records)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {preview.transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {formatDate(tx.date, dateFormat)}
                    </td>
                    <td className="px-4 py-3 capitalize">{tx.type}</td>
                    <td className="px-4 py-3">{tx.category}</td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      {tx.description}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-semibold ${
                        tx.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {formatCurrency(tx.amount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
