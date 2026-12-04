import { Bell, Menu, Moon, Plus, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { userApi } from '../../services/financeApi.js';

export function Navbar({ onOpenMobileNav, title }) {
  const { user, activeTheme, setThemePreference } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);

  useEffect(() => {
    let active = true;
    userApi
      .getNotifications()
      .then((list) => {
        if (active) setNotifications(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  async function handleToggleTheme() {
    const next = activeTheme === 'dark' ? 'light' : 'dark';
    setThemePreference(next);
    try {
      await userApi.updateProfile({ theme: next });
    } catch {
      // local preference already updated
    }
  }

  async function handleMarkRead(id) {
    try {
      await userApi.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    } catch {
      // ignore
    }
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white/90 px-3 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 sm:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="shrink-0 rounded-xl p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 sm:p-2 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="truncate text-base font-bold text-slate-900 dark:text-white sm:text-xl">
          {title}
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        <Link
          to="/transactions/new"
          aria-label="Add Transaction"
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 p-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 sm:px-3 sm:py-2 sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Add Transaction</span>
        </Link>

        <button
          type="button"
          onClick={handleToggleTheme}
          aria-label="Toggle color theme"
          className="rounded-xl border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 sm:p-2"
        >
          {activeTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowNotifs((v) => !v)}
            aria-label="Notifications"
            className="relative rounded-xl border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 sm:p-2"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifs && (
            <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:w-80">
              <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  Alerts & Notifications
                </span>
                <span className="text-xs text-slate-500">{unreadCount} unread</span>
              </div>
              {notifications.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  No notifications yet.
                </p>
              ) : (
                <ul className="max-h-64 space-y-2 overflow-y-auto">
                  {notifications.slice(0, 8).map((n) => (
                    <li
                      key={n.id}
                      onClick={() => !n.read && handleMarkRead(n.id)}
                      className={`cursor-pointer rounded-xl p-2.5 text-xs transition ${
                        n.read
                          ? 'bg-slate-50 text-slate-500 dark:bg-slate-800/40 dark:text-slate-400'
                          : 'bg-amber-50 text-slate-800 dark:bg-amber-900/20 dark:text-slate-100'
                      }`}
                    >
                      <p className="font-semibold">{n.title}</p>
                      <p className="mt-0.5 text-[11px] opacity-90">{n.message}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <Link
          to="/profile"
          className="flex items-center gap-2 rounded-xl border border-slate-200 p-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 sm:px-2.5 sm:py-1.5"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-navy-800 text-xs font-bold text-white">
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </span>
          <span className="hidden max-w-[110px] truncate md:inline">{user?.name}</span>
        </Link>
      </div>
    </header>
  );
}
