import { zodResolver } from '@hookform/resolvers/zod';
import { Wallet } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { getApiErrorMessage } from '../services/api.js';
import { authApi } from '../services/financeApi.js';
import { forgotPasswordSchema } from '../validations/schemas.js';

export function ForgotPasswordPage() {
  const [devResetToken, setDevResetToken] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
  });

  async function onSubmit({ email }) {
    try {
      const res = await authApi.forgotPassword(email);
      setSubmitted(true);
      if (res?.data?.devResetToken) {
        setDevResetToken(res.data.devResetToken);
      }
      toast.success('Reset instructions processed');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-navy-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 text-center">
          <Link to="/" className="mx-auto mb-3 inline-flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Wallet className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold text-slate-900 dark:text-white">
              FinPulse
            </span>
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Forgot Password
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Enter your registered email to receive a password reset link
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label
              htmlFor="fp-email"
              className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Email Address
            </label>
            <input
              id="fp-email"
              type="email"
              placeholder="you@example.com"
              {...register('email')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {isSubmitting ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>

        {submitted && (
          <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
            If an account exists for that email, a reset link has been sent.
            {devResetToken && (
              <div className="mt-2">
                <p className="font-semibold">Local Dev Reset Link:</p>
                <Link
                  to={`/reset-password?token=${devResetToken}`}
                  className="underline"
                >
                  Click here to reset your password
                </Link>
              </div>
            )}
          </div>
        )}

        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-emerald-600">
            Back to login
          </Link>
        </p>
      </div>
    </div>
  );
}
