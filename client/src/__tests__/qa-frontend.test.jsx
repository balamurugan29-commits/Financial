import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';
import {
  analyticsApi,
  authApi,
  budgetApi,
  dashboardApi,
  reportApi,
  transactionApi,
  userApi,
} from '../services/financeApi.js';

vi.mock('../services/financeApi.js', () => ({
  authApi: {
    csrf: vi.fn().mockResolvedValue('csrf-123'),
    refresh: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn().mockResolvedValue({ success: true }),
  },
  dashboardApi: {
    summary: vi.fn(),
    recent: vi.fn(),
    charts: vi.fn(),
  },
  transactionApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    getById: vi.fn(),
  },
  budgetApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
  analyticsApi: {
    overview: vi.fn(),
    categoryBreakdown: vi.fn(),
    monthlyTrends: vi.fn(),
  },
  reportApi: {
    exportCsv: vi.fn(),
    exportPdf: vi.fn(),
  },
  userApi: {
    getNotifications: vi.fn().mockResolvedValue([]),
    updateProfile: vi.fn(),
    verifyEmail: vi.fn(),
    changePassword: vi.fn(),
    markNotificationRead: vi.fn(),
  },
}));

describe('QA Frontend Functional & XSS Safety Suite', () => {
  const authedUser = {
    id: 'user-1',
    name: 'Meera Krishnan',
    email: 'meera@example.com',
    currency: 'INR',
    dateFormat: 'DD/MM/YYYY',
    theme: 'light',
    notifications: { budgetAlerts: true, weeklySummary: true, emailNotifications: false },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    authApi.csrf.mockResolvedValue('csrf-123');
    authApi.refresh.mockResolvedValue({
      accessToken: 'valid-token',
      user: authedUser,
    });
    userApi.getNotifications.mockResolvedValue([]);
  });

  it('TC-SEC-006: renders script-like transaction descriptions safely as text without executing scripts', async () => {
    window.__xssExecuted = false;
    transactionApi.list.mockResolvedValue({
      transactions: [
        {
          id: 'tx-xss',
          type: 'expense',
          amount: 500,
          category: 'Food',
          description: '<script>window.__xssExecuted = true;</script>',
          date: '2026-12-01T00:00:00.000Z',
          paymentMethod: 'Card',
          notes: '<img src=x onerror="window.__xssExecuted=true">',
        },
      ],
      pagination: { page: 1, totalPages: 1, total: 1 },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/transactions']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(
      await screen.findByText('<script>window.__xssExecuted = true;</script>')
    ).toBeInTheDocument();
    expect(window.__xssExecuted).toBe(false);
  });

  it('opens delete confirmation dialog and deletes a transaction when confirmed', async () => {
    const user = userEvent.setup();
    transactionApi.list.mockResolvedValue({
      transactions: [
        {
          id: 'tx-1',
          type: 'expense',
          amount: 250,
          category: 'Food',
          description: 'Coffee Shop',
          date: '2026-12-01T00:00:00.000Z',
          paymentMethod: 'UPI',
        },
      ],
      pagination: { page: 1, totalPages: 1, total: 1 },
    });
    transactionApi.remove.mockResolvedValue({ success: true });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/transactions']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    await screen.findByText('Coffee Shop');
    await user.click(screen.getByRole('button', { name: /delete transaction/i }));
    expect(await screen.findByText(/delete transaction/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^delete$/i }));
    await waitFor(() => {
      expect(transactionApi.remove).toHaveBeenCalledWith('tx-1');
    });
  });

  it('renders budgets, opens Create Budget modal, and submits budget', async () => {
    const user = userEvent.setup();
    budgetApi.list.mockResolvedValue([]);
    budgetApi.create.mockResolvedValue({
      id: 'b-1',
      category: 'Food',
      limit: 8000,
      spent: 0,
      remaining: 8000,
      utilization: 0,
      alertLevel: 'normal',
      month: 12,
      year: 2026,
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/budgets']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    await screen.findByText(/no budgets for this period/i);
    await user.click(screen.getByRole('button', { name: /create budget/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/spending limit/i), '8000');
    await user.click(within(dialog).getByRole('button', { name: /^create budget$/i }));

    await waitFor(() => {
      expect(budgetApi.create).toHaveBeenCalledTimes(1);
    });
  });

  it('renders Reports page and triggers CSV and PDF exports', async () => {
    const user = userEvent.setup();
    analyticsApi.overview.mockResolvedValue({
      summary: { totalIncome: 50000, totalExpenses: 10000, netSavings: 40000, savingsRate: 80 },
      spendingSeries: [],
      topCategories: [],
      transactionCount: 1,
    });
    transactionApi.list.mockResolvedValue({
      transactions: [
        {
          id: 't-r1',
          type: 'income',
          amount: 50000,
          category: 'Salary',
          description: 'Salary Credit',
          date: '2026-12-01T00:00:00.000Z',
        },
      ],
      pagination: { page: 1, totalPages: 1, total: 1 },
    });
    reportApi.exportCsv.mockResolvedValue(new Blob(['Date,Amount\n2026-12-01,50000']));
    reportApi.exportPdf.mockResolvedValue(new Blob(['%PDF-1.4']));

    const origCreateObjectURL = window.URL.createObjectURL;
    const origRevokeObjectURL = window.URL.revokeObjectURL;
    window.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    window.URL.revokeObjectURL = vi.fn();

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/reports']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    await screen.findByText('Salary Credit');
    await user.click(screen.getByRole('button', { name: /export csv/i }));
    await waitFor(() => expect(reportApi.exportCsv).toHaveBeenCalledTimes(1));

    await user.click(screen.getByRole('button', { name: /export pdf report/i }));
    await waitFor(() => expect(reportApi.exportPdf).toHaveBeenCalledTimes(1));

    window.URL.createObjectURL = origCreateObjectURL;
    window.URL.revokeObjectURL = origRevokeObjectURL;
  });

  it('logs out user from sidebar Sign Out button and redirects to /login', async () => {
    const user = userEvent.setup();
    dashboardApi.summary.mockResolvedValue({
      totalIncome: 0,
      totalExpenses: 0,
      currentBalance: 0,
      totalSavings: 0,
      monthlyBudget: 0,
      budgetUtilization: 0,
      savingsRate: 0,
      monthlyIncome: 0,
      monthlyExpenses: 0,
      monthlySavings: 0,
      previousMonthExpenses: 0,
      spendingChangePercent: 0,
      highestSpendingCategory: null,
    });
    dashboardApi.recent.mockResolvedValue([]);
    dashboardApi.charts.mockResolvedValue({
      expenseByCategory: [],
      monthlyIncomeVsExpense: [],
      balanceTrend: [],
      financialGrowth: [],
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    await screen.findByText(/welcome back, meera/i);
    await user.click(screen.getByRole('button', { name: /sign out/i }));

    await waitFor(() => {
      expect(authApi.logout).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText(/sign in to your account/i)).toBeInTheDocument();
  });
});
