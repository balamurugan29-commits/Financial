export const INCOME_CATEGORIES = [
  'Salary',
  'Freelancing',
  'Business',
  'Investments',
  'Other income',
];

export const EXPENSE_CATEGORIES = [
  'Food',
  'Shopping',
  'Rent',
  'Transport',
  'Entertainment',
  'Education',
  'Healthcare',
  'Bills',
  'Travel',
  'Other expenses',
];

export const BUDGET_CATEGORIES = ['Overall', ...EXPENSE_CATEGORIES];

export const PAYMENT_METHODS = [
  'Cash',
  'Card',
  'UPI',
  'Bank Transfer',
  'Wallet',
  'Other',
];

export const CURRENCIES = {
  INR: { code: 'INR', symbol: '₹', locale: 'en-IN', label: 'INR (₹) — Indian Rupee' },
  USD: { code: 'USD', symbol: '$', locale: 'en-US', label: 'USD ($) — US Dollar' },
  EUR: { code: 'EUR', symbol: '€', locale: 'de-DE', label: 'EUR (€) — Euro' },
  GBP: { code: 'GBP', symbol: '£', locale: 'en-GB', label: 'GBP (£) — British Pound' },
};

export const DATE_FORMATS = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'];

export const CHART_COLORS = [
  '#10B981',
  '#0EA5E9',
  '#6366F1',
  '#F59E0B',
  '#EC4899',
  '#8B5CF6',
  '#14B8A6',
  '#F97316',
  '#EF4444',
  '#64748B',
];

export const MONTH_OPTIONS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];
