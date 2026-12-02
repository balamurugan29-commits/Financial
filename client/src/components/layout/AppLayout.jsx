import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar.jsx';
import { Sidebar } from './Sidebar.jsx';

const PAGE_TITLES = {
  '/dashboard': 'Financial Dashboard',
  '/transactions': 'Transactions',
  '/transactions/new': 'Add Transaction',
  '/budgets': 'Budget Management',
  '/analytics': 'Financial Analytics',
  '/reports': 'Export & Reports',
  '/profile': 'Profile',
  '/settings': 'Settings',
};

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  const title =
    PAGE_TITLES[pathname] ||
    (pathname.includes('/transactions/') ? 'Edit Transaction' : 'FinPulse');

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar title={title} onOpenMobileNav={() => setMobileOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
