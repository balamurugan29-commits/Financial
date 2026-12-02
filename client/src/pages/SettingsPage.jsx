import { zodResolver } from '@hookform/resolvers/zod';
import { Bell, Info, Palette } from 'lucide-react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import { getApiErrorMessage } from '../services/api.js';
import { userApi } from '../services/financeApi.js';
import { CURRENCIES, DATE_FORMATS } from '../utils/constants.js';
import { settingsSchema } from '../validations/schemas.js';

export function SettingsPage() {
  const { user, updateUser, setThemePreference } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      currency: user?.currency || 'INR',
      dateFormat: user?.dateFormat || 'DD/MM/YYYY',
      theme: user?.theme || 'light',
      notifications: {
        budgetAlerts: user?.notifications?.budgetAlerts ?? true,
        weeklySummary: user?.notifications?.weeklySummary ?? true,
        emailNotifications: user?.notifications?.emailNotifications ?? false,
      },
    },
  });

  async function onSubmit(values) {
    try {
      const res = await userApi.updateProfile(values);
      updateUser(res.data.user);
      setThemePreference(values.theme);
      toast.success('Preferences saved');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save settings'));
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center gap-2">
            <Palette className="h-5 w-5 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Display, Currency & Formatting
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="set-currency"
                className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Preferred Currency
              </label>
              <select
                id="set-currency"
                {...register('currency')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {Object.values(CURRENCIES).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="set-date-format"
                className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Date Format
              </label>
              <select
                id="set-date-format"
                {...register('dateFormat')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {DATE_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="set-theme"
                className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Theme
              </label>
              <select
                id="set-theme"
                {...register('theme')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System Default</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
            <span>
              Changing your preferred currency updates display formatting across dashboards
              and reports without altering or silently converting previously recorded
              transaction numbers.
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center gap-2">
            <Bell className="h-5 w-5 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Notification Preferences
            </h2>
          </div>

          <div className="space-y-3">
            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Budget Threshold Alerts
                </p>
                <p className="text-xs text-slate-500">
                  Receive alerts when spending hits 70%, 90%, or 100% of a budget
                </p>
              </div>
              <input
                type="checkbox"
                {...register('notifications.budgetAlerts')}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Weekly Financial Digest
                </p>
                <p className="text-xs text-slate-500">
                  Include weekly cash-flow summaries in your account digest
                </p>
              </div>
              <input
                type="checkbox"
                {...register('notifications.weeklySummary')}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Email Notifications
                </p>
                <p className="text-xs text-slate-500">
                  Allow important account and budget emails when SMTP is configured
                </p>
              </div>
              <input
                type="checkbox"
                {...register('notifications.emailNotifications')}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
          >
            {isSubmitting ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
