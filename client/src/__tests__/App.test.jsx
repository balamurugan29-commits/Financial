import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App.jsx';
import { TransactionForm } from '../components/transactions/TransactionForm.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';
import { authApi, dashboardApi } from '../services/financeApi.js';
import { formatCurrency, formatDate } from '../utils/formatters.js';

vi.mock('../services/financeApi.js', () => ({
  authApi: {
    refresh: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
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
  userApi: {
    getNotifications: vi.fn().mockResolvedValue([]),
    updateProfile: vi.fn(),
  },
}));

describe('FinPulse Frontend Unit & Component Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authApi.refresh.mockRejectedValue(new Error('No session'));
  });

  it('formats currencies and dates consistently', () => {
    expect(formatCurrency(12500.5, 'USD')).toBe('$12,500.50');
    expect(formatCurrency(8000, 'INR')).toContain('8,000.00');
    expect(formatCurrency(500, 'GBP')).toContain('£500.00');
    expect(formatDate('2026-11-05T00:00:00.000Z', 'DD/MM/YYYY')).toBe('05/11/2026');
    expect(formatDate('2026-11-05T00:00:00.000Z', 'MM/DD/YYYY')).toBe('11/05/2026');
    expect(formatDate('2026-11-05T00:00:00.000Z', 'YYYY-MM-DD')).toBe('2026-11-05');
  });

  it('redirects unauthenticated users from protected /dashboard route to /login', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/sign in to your account/i)).toBeInTheDocument();
    });
  });

  it('validates registration form inputs and password matching', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/register']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/create your account/i)).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/full name/i), 'Test User');
    await user.type(screen.getByLabelText(/email address/i), 'bad-email');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123');
    await user.type(screen.getByLabelText(/confirm password/i), 'Mismatch123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();
    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
  });

  it('switches categories when toggling transaction type and submits valid form', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn();

    render(<TransactionForm onSubmit={handleSubmit} />);

    // Default expense category includes Food
    expect(screen.getByLabelText(/category/i)).toHaveValue('Food');

    // Switch to income -> Salary becomes available
    await user.click(screen.getByRole('button', { name: /^income$/i }));
    expect(screen.getByLabelText(/category/i)).toHaveValue('Salary');

    await user.type(screen.getByLabelText(/amount/i), '25000');
    await user.type(screen.getByLabelText(/description/i), 'Consulting retainer');
    await user.click(screen.getByRole('button', { name: /save transaction/i }));

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledTimes(1);
    });
    expect(handleSubmit.mock.calls[0][0]).toMatchObject({
      type: 'income',
      category: 'Salary',
      amount: '25000',
      description: 'Consulting retainer',
    });
  });

  it('renders authenticated dashboard data from backend APIs', async () => {
    authApi.refresh.mockResolvedValue({
      accessToken: 'test-token',
      user: { id: 'u1', name: 'Priya Nair', email: 'priya@example.com', currency: 'INR' },
    });
    dashboardApi.summary.mockResolvedValue({
      totalIncome: 120000,
      totalExpenses: 45000,
      currentBalance: 75000,
      totalSavings: 75000,
      monthlyBudget: 60000,
      budgetUtilization: 75,
      savingsRate: 62.5,
      monthlyIncome: 120000,
      monthlyExpenses: 45000,
      monthlySavings: 75000,
      previousMonthExpenses: 40000,
      spendingChangePercent: 12.5,
      highestSpendingCategory: { category: 'Rent', amount: 25000, percentage: 55.6 },
    });
    dashboardApi.recent.mockResolvedValue([
      {
        id: 't1',
        type: 'expense',
        category: 'Rent',
        description: 'Apartment Rent',
        amount: 25000,
        date: '2026-12-01T00:00:00.000Z',
      },
    ]);
    dashboardApi.charts.mockResolvedValue({
      expenseByCategory: [{ category: 'Rent', amount: 25000, percentage: 100 }],
      monthlyIncomeVsExpense: [
        { label: 'Dec 26', income: 120000, expenses: 45000, savings: 75000 },
      ],
      balanceTrend: [{ label: 'Dec 26', balance: 75000, monthlyNet: 75000 }],
      financialGrowth: [
        { label: 'Dec 26', netWorth: 75000, cumulativeIncome: 120000, cumulativeExpenses: 45000 },
      ],
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/welcome back, priya/i)).toBeInTheDocument();
    });
    expect(screen.getByText('Apartment Rent')).toBeInTheDocument();
    expect(screen.getAllByText('62.5%').length).toBeGreaterThanOrEqual(1);
  });

  it('displays API error banner when dashboard fetch fails', async () => {
    authApi.refresh.mockResolvedValue({
      accessToken: 'test-token',
      user: { id: 'u1', name: 'Priya Nair', email: 'priya@example.com', currency: 'INR' },
    });
    dashboardApi.summary.mockRejectedValue(new Error('Network offline'));
    dashboardApi.recent.mockRejectedValue(new Error('Network offline'));
    dashboardApi.charts.mockRejectedValue(new Error('Network offline'));

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText(/network offline/i)).toBeInTheDocument();
  });
});
