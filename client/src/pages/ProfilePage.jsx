import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, KeyRound, LogOut, Shield, User } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import {
  getApiErrorMessage,
  setAccessToken,
  setCsrfToken,
} from '../services/api.js';
import { userApi } from '../services/financeApi.js';
import { changePasswordSchema, profileSchema } from '../validations/schemas.js';

export function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const [devVerifyToken, setDevVerifyToken] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [verifying, setVerifying] = useState(false);

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      email: user?.email || '',
      currentPassword: '',
    },
  });

  const watchedEmail = profileForm.watch('email');
  const emailChanged =
    Boolean(watchedEmail) &&
    watchedEmail.trim().toLowerCase() !== (user?.email || '').toLowerCase();

  const passwordForm = useForm({
    resolver: zodResolver(changePasswordSchema),
  });

  async function onUpdateProfile(values) {
    if (emailChanged && !values.currentPassword) {
      profileForm.setError('currentPassword', {
        message: 'Current password is required to change your email address',
      });
      return;
    }
    const payload = { name: values.name };
    if (emailChanged) {
      payload.email = values.email;
      payload.currentPassword = values.currentPassword;
    }
    try {
      const res = await userApi.updateProfile(payload);
      updateUser(res.data.user);
      profileForm.setValue('currentPassword', '');
      if (res.data.emailVerificationPending) {
        toast.success('Verification sent to your new email address');
        if (res.data.devEmailVerificationToken) {
          setDevVerifyToken(res.data.devEmailVerificationToken);
        }
      } else {
        toast.success('Profile updated');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update profile'));
    }
  }

  async function handleVerifyEmail(e) {
    e.preventDefault();
    if (!verificationCode.trim()) return;
    setVerifying(true);
    try {
      const updatedUser = await userApi.verifyEmail(verificationCode.trim());
      updateUser(updatedUser);
      setVerificationCode('');
      setDevVerifyToken('');
      toast.success('Email verified and updated!');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Invalid verification token'));
    } finally {
      setVerifying(false);
    }
  }

  async function onChangePassword(values) {
    try {
      const res = await userApi.changePassword(values);
      if (res?.data?.accessToken) setAccessToken(res.data.accessToken);
      if (res?.data?.csrfToken) setCsrfToken(res.data.csrfToken);
      passwordForm.reset();
      toast.success('Password changed successfully');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to change password'));
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Profile overview card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-800 text-xl font-bold text-white">
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {user?.name}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">{user?.email}</p>
            <div className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Shield className="h-3.5 w-3.5" /> Protected Account
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400"
        >
          <LogOut className="h-4 w-4" /> Logout
        </button>
      </div>

      {/* Edit Name & Email */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2">
          <User className="h-5 w-5 text-emerald-600" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Personal Details
          </h3>
        </div>

        <form onSubmit={profileForm.handleSubmit(onUpdateProfile)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
              Full Name
            </label>
            <input
              type="text"
              {...profileForm.register('name')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            {profileForm.formState.errors.name && (
              <p className="mt-1 text-xs text-red-500">
                {profileForm.formState.errors.name.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
              Email Address
            </label>
            <input
              type="email"
              {...profileForm.register('email')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            {profileForm.formState.errors.email && (
              <p className="mt-1 text-xs text-red-500">
                {profileForm.formState.errors.email.message}
              </p>
            )}
            <p className="mt-1 text-xs text-slate-500">
              Changing your email requires your current password and email verification.
            </p>
          </div>

          {emailChanged && (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                Current Password (Re-authentication required)
              </label>
              <input
                type="password"
                autoComplete="current-password"
                placeholder="Confirm your current password"
                {...profileForm.register('currentPassword')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              {profileForm.formState.errors.currentPassword && (
                <p className="mt-1 text-xs text-red-500">
                  {profileForm.formState.errors.currentPassword.message}
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={profileForm.formState.isSubmitting}
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {profileForm.formState.isSubmitting ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        {user?.pendingEmail && (
          <form
            onSubmit={handleVerifyEmail}
            className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-950/30"
          >
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
              Pending email verification for {user.pendingEmail}
            </p>
            {devVerifyToken && (
              <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                Dev Verification Token: <code className="font-mono">{devVerifyToken}</code>
              </p>
            )}
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value)}
                placeholder="Enter verification token"
                className="flex-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs dark:border-amber-800 dark:bg-slate-900"
              />
              <button
                type="submit"
                disabled={verifying}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {verifying ? 'Verifying...' : 'Verify'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Change Password */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-emerald-600" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Change Password
          </h3>
        </div>

        <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
              Current Password
            </label>
            <input
              type="password"
              {...passwordForm.register('currentPassword')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            {passwordForm.formState.errors.currentPassword && (
              <p className="mt-1 text-xs text-red-500">
                {passwordForm.formState.errors.currentPassword.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                New Password
              </label>
              <input
                type="password"
                {...passwordForm.register('newPassword')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              {passwordForm.formState.errors.newPassword && (
                <p className="mt-1 text-xs text-red-500">
                  {passwordForm.formState.errors.newPassword.message}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                Confirm New Password
              </label>
              <input
                type="password"
                {...passwordForm.register('confirmPassword')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              {passwordForm.formState.errors.confirmPassword && (
                <p className="mt-1 text-xs text-red-500">
                  {passwordForm.formState.errors.confirmPassword.message}
                </p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={passwordForm.formState.isSubmitting}
            className="rounded-xl bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-60"
          >
            {passwordForm.formState.isSubmitting ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
