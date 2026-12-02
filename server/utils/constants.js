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
  INR: { code: 'INR', symbol: '₹', locale: 'en-IN', name: 'Indian Rupee' },
  USD: { code: 'USD', symbol: '$', locale: 'en-US', name: 'US Dollar' },
  EUR: { code: 'EUR', symbol: '€', locale: 'de-DE', name: 'Euro' },
  GBP: { code: 'GBP', symbol: '£', locale: 'en-GB', name: 'British Pound' },
};

export const DATE_FORMATS = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'];

export const THEMES = ['light', 'dark', 'system'];

export const BUDGET_THRESHOLDS = {
  WARNING: 70,
  HIGH_WARNING: 90,
  EXCEEDED: 100,
};
