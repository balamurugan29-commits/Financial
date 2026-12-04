import mongoose from 'mongoose';
import { Budget } from '../models/Budget.js';
import { Transaction } from '../models/Transaction.js';
import { minorToMajor } from '../utils/money.js';
import { getMonthRangeUtc } from './budgetService.js';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function monthLabel(year, month) {
  return `${MONTH_NAMES[month - 1]} ${String(year).slice(-2)}`;
}

function buildDateFilter(startDate, endDate) {
  if (!startDate && !endDate) return null;
  const range = {};
  if (startDate) {
    const s = new Date(startDate);
    if (!Number.isNaN(s.getTime())) range.$gte = s;
  }
  if (endDate) {
    const e = new Date(endDate);
    if (!Number.isNaN(e.getTime())) {
      if (typeof endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(endDate.trim())) {
        e.setUTCHours(23, 59, 59, 999);
      }
      range.$lte = e;
    }
  }
  return Object.keys(range).length > 0 ? range : null;
}

export async function getDashboardSummary(userId, { startDate, endDate } = {}) {
  const uid = new mongoose.Types.ObjectId(userId);
  const now = new Date();
  const curMonth = now.getUTCMonth() + 1;
  const curYear = now.getUTCFullYear();
  const prevMonthDate = new Date(Date.UTC(curYear, curMonth - 2, 1));
  const prevMonth = prevMonthDate.getUTCMonth() + 1;
  const prevYear = prevMonthDate.getUTCFullYear();

  const curRange = getMonthRangeUtc(curMonth, curYear);
  const prevRange = getMonthRangeUtc(prevMonth, prevYear);
  const dateFilter = buildDateFilter(startDate, endDate);

  const overallMatch = { userId: uid };
  if (dateFilter) overallMatch.date = dateFilter;

  const topCatMatch = {
    userId: uid,
    type: 'expense',
    date: dateFilter || { $gte: curRange.start, $lt: curRange.end },
  };

  const [overallAgg, curMonthAgg, prevMonthAgg, topCatAgg, budgets] = await Promise.all([
    Transaction.aggregate([
      { $match: overallMatch },
      { $group: { _id: '$type', totalMinor: { $sum: '$amountMinor' } } },
    ]),
    Transaction.aggregate([
      { $match: { userId: uid, date: { $gte: curRange.start, $lt: curRange.end } } },
      { $group: { _id: '$type', totalMinor: { $sum: '$amountMinor' } } },
    ]),
    Transaction.aggregate([
      {
        $match: {
          userId: uid,
          type: 'expense',
          date: { $gte: prevRange.start, $lt: prevRange.end },
        },
      },
      { $group: { _id: null, totalMinor: { $sum: '$amountMinor' } } },
    ]),
    Transaction.aggregate([
      { $match: topCatMatch },
      { $group: { _id: '$category', totalMinor: { $sum: '$amountMinor' } } },
      { $sort: { totalMinor: -1 } },
      { $limit: 1 },
    ]),
    Budget.find({ userId: uid, month: curMonth, year: curYear }),
  ]);

  const toMap = (rows) => {
    const map = { income: 0, expense: 0 };
    for (const r of rows) {
      map[r._id] = r.totalMinor || 0;
    }
    return map;
  };

  const overall = toMap(overallAgg);
  const current = toMap(curMonthAgg);

  const totalIncomeMinor = overall.income;
  const totalExpensesMinor = overall.expense;
  const currentBalanceMinor = totalIncomeMinor - totalExpensesMinor;

  const monthlyIncomeMinor = current.income;
  const monthlyExpensesMinor = current.expense;
  const monthlySavingsMinor = monthlyIncomeMinor - monthlyExpensesMinor;
  const previousMonthExpensesMinor = prevMonthAgg[0]?.totalMinor || 0;

  let spendingChangePercent = 0;
  if (previousMonthExpensesMinor > 0) {
    spendingChangePercent = Number(
      (
        ((monthlyExpensesMinor - previousMonthExpensesMinor) /
          previousMonthExpensesMinor) *
        100
      ).toFixed(1)
    );
  } else if (monthlyExpensesMinor > 0) {
    spendingChangePercent = 100;
  }

  // Monthly budget: prefer 'Overall' budget if defined, otherwise sum category budgets
  const overallBudget = budgets.find((b) => b.category === 'Overall');
  const monthlyBudgetMinor = overallBudget
    ? overallBudget.limitMinor
    : budgets.reduce((sum, b) => sum + b.limitMinor, 0);

  const budgetUtilization =
    monthlyBudgetMinor > 0
      ? Number(((monthlyExpensesMinor / monthlyBudgetMinor) * 100).toFixed(1))
      : 0;

  const baseIncomeForRate = dateFilter
    ? totalIncomeMinor
    : monthlyIncomeMinor > 0
      ? monthlyIncomeMinor
      : totalIncomeMinor;
  const baseSavingsForRate = dateFilter
    ? currentBalanceMinor
    : monthlyIncomeMinor > 0
      ? monthlySavingsMinor
      : currentBalanceMinor;
  const savingsRate =
    baseIncomeForRate > 0
      ? Number(((baseSavingsForRate / baseIncomeForRate) * 100).toFixed(1))
      : 0;

  const topCatBaseExpense = dateFilter ? totalExpensesMinor : monthlyExpensesMinor;
  const topCat = topCatAgg[0]
    ? {
        category: topCatAgg[0]._id,
        amount: minorToMajor(topCatAgg[0].totalMinor),
        percentage:
          topCatBaseExpense > 0
            ? Number(((topCatAgg[0].totalMinor / topCatBaseExpense) * 100).toFixed(1))
            : 0,
      }
    : null;

  return {
    totalIncome: minorToMajor(totalIncomeMinor),
    totalExpenses: minorToMajor(totalExpensesMinor),
    currentBalance: minorToMajor(currentBalanceMinor),
    totalSavings: minorToMajor(Math.max(0, currentBalanceMinor)),
    monthlyBudget: minorToMajor(monthlyBudgetMinor),
    monthlyBudgetSpent: minorToMajor(monthlyExpensesMinor),
    budgetUtilization,
    savingsRate,
    monthlyIncome: minorToMajor(monthlyIncomeMinor),
    monthlyExpenses: minorToMajor(monthlyExpensesMinor),
    monthlySavings: minorToMajor(monthlySavingsMinor),
    previousMonthExpenses: minorToMajor(previousMonthExpensesMinor),
    spendingChangePercent,
    highestSpendingCategory: topCat,
    currentPeriod: { month: curMonth, year: curYear },
  };
}

export async function getRecentTransactions(userId, limit = 6) {
  const safeLimit = Math.min(20, Math.max(1, Number(limit) || 6));
  const docs = await Transaction.find({ userId })
    .sort({ date: -1, createdAt: -1 })
    .limit(safeLimit);
  return docs.map((d) => d.toJSON());
}

export async function getDashboardCharts(userId, { months = 6, startDate, endDate } = {}) {
  const uid = new mongoose.Types.ObjectId(userId);
  const safeMonths = Math.min(24, Math.max(3, Number(months) || 6));

  const now = new Date();
  const startMonthDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (safeMonths - 1), 1)
  );
  const dateFilter = buildDateFilter(startDate, endDate);

  const categoryMatch = { userId: uid, type: 'expense' };
  if (dateFilter) categoryMatch.date = dateFilter;

  const monthlyMatch = {
    userId: uid,
    date: dateFilter || { $gte: startMonthDate },
  };

  const [categoryRows, monthlyRows, priorBalanceAgg] = await Promise.all([
    Transaction.aggregate([
      { $match: categoryMatch },
      { $group: { _id: '$category', totalMinor: { $sum: '$amountMinor' } } },
      { $sort: { totalMinor: -1 } },
    ]),
    Transaction.aggregate([
      { $match: monthlyMatch },
      {
        $group: {
          _id: {
            year: { $year: '$date' },
            month: { $month: '$date' },
            type: '$type',
          },
          totalMinor: { $sum: '$amountMinor' },
        },
      },
    ]),
    Transaction.aggregate([
      { $match: { userId: uid, date: { $lt: startMonthDate } } },
      { $group: { _id: '$type', totalMinor: { $sum: '$amountMinor' } } },
    ]),
  ]);

  const totalExpenseMinor = categoryRows.reduce((s, r) => s + r.totalMinor, 0);
  const expenseByCategory = categoryRows.map((r) => ({
    category: r._id,
    amount: minorToMajor(r.totalMinor),
    percentage:
      totalExpenseMinor > 0
        ? Number(((r.totalMinor / totalExpenseMinor) * 100).toFixed(1))
        : 0,
  }));

  // Build ordered month slots
  const monthlyMap = new Map();
  for (let i = safeMonths - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const key = `${y}-${String(m).padStart(2, '0')}`;
    monthlyMap.set(key, {
      monthKey: key,
      label: monthLabel(y, m),
      incomeMinor: 0,
      expenseMinor: 0,
    });
  }

  for (const row of monthlyRows) {
    const key = `${row._id.year}-${String(row._id.month).padStart(2, '0')}`;
    const slot = monthlyMap.get(key);
    if (slot) {
      if (row._id.type === 'income') slot.incomeMinor += row.totalMinor;
      if (row._id.type === 'expense') slot.expenseMinor += row.totalMinor;
    }
  }

  let priorIncomeMinor = 0;
  let priorExpenseMinor = 0;
  for (const r of priorBalanceAgg) {
    if (r._id === 'income') priorIncomeMinor = r.totalMinor;
    if (r._id === 'expense') priorExpenseMinor = r.totalMinor;
  }

  let runningBalanceMinor = priorIncomeMinor - priorExpenseMinor;
  let cumIncomeMinor = priorIncomeMinor;
  let cumExpenseMinor = priorExpenseMinor;

  const monthlyIncomeVsExpense = [];
  const balanceTrend = [];
  const financialGrowth = [];

  for (const slot of monthlyMap.values()) {
    const netMinor = slot.incomeMinor - slot.expenseMinor;
    runningBalanceMinor += netMinor;
    cumIncomeMinor += slot.incomeMinor;
    cumExpenseMinor += slot.expenseMinor;

    monthlyIncomeVsExpense.push({
      monthKey: slot.monthKey,
      label: slot.label,
      income: minorToMajor(slot.incomeMinor),
      expenses: minorToMajor(slot.expenseMinor),
      savings: minorToMajor(netMinor),
    });

    balanceTrend.push({
      monthKey: slot.monthKey,
      label: slot.label,
      balance: minorToMajor(runningBalanceMinor),
      monthlyNet: minorToMajor(netMinor),
    });

    financialGrowth.push({
      monthKey: slot.monthKey,
      label: slot.label,
      netWorth: minorToMajor(runningBalanceMinor),
      cumulativeIncome: minorToMajor(cumIncomeMinor),
      cumulativeExpenses: minorToMajor(cumExpenseMinor),
    });
  }

  return {
    expenseByCategory,
    monthlyIncomeVsExpense,
    balanceTrend,
    financialGrowth,
  };
}

export async function getAnalyticsOverview(
  userId,
  { startDate, endDate, granularity = 'monthly' } = {}
) {
  const uid = new mongoose.Types.ObjectId(userId);
  const match = { userId: uid };
  const dateFilter = buildDateFilter(startDate, endDate);
  if (dateFilter) {
    match.date = dateFilter;
  }

  const groupFormatMap = {
    daily: '%Y-%m-%d',
    weekly: '%Y-W%V',
    monthly: '%Y-%m',
    yearly: '%Y',
  };
  const dateFormat = groupFormatMap[granularity] || '%Y-%m';

  const [totalsAgg, seriesAgg, topCategoriesAgg, count] = await Promise.all([
    Transaction.aggregate([
      { $match: match },
      { $group: { _id: '$type', totalMinor: { $sum: '$amountMinor' }, count: { $sum: 1 } } },
    ]),
    Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            period: { $dateToString: { format: dateFormat, date: '$date' } },
            type: '$type',
          },
          totalMinor: { $sum: '$amountMinor' },
        },
      },
      { $sort: { '_id.period': 1 } },
    ]),
    Transaction.aggregate([
      { $match: { ...match, type: 'expense' } },
      {
        $group: {
          _id: '$category',
          totalMinor: { $sum: '$amountMinor' },
          count: { $sum: 1 },
        },
      },
      { $sort: { totalMinor: -1 } },
    ]),
    Transaction.countDocuments(match),
  ]);

  let incomeMinor = 0;
  let expenseMinor = 0;
  for (const row of totalsAgg) {
    if (row._id === 'income') incomeMinor = row.totalMinor;
    if (row._id === 'expense') expenseMinor = row.totalMinor;
  }

  const periodMap = new Map();
  for (const row of seriesAgg) {
    const p = row._id.period;
    if (!periodMap.has(p)) {
      periodMap.set(p, { period: p, incomeMinor: 0, expenseMinor: 0 });
    }
    const entry = periodMap.get(p);
    if (row._id.type === 'income') entry.incomeMinor += row.totalMinor;
    if (row._id.type === 'expense') entry.expenseMinor += row.totalMinor;
  }

  const spendingSeries = Array.from(periodMap.values()).map((item) => {
    const netMinor = item.incomeMinor - item.expenseMinor;
    const rate =
      item.incomeMinor > 0
        ? Number(((netMinor / item.incomeMinor) * 100).toFixed(1))
        : 0;
    return {
      period: item.period,
      income: minorToMajor(item.incomeMinor),
      expenses: minorToMajor(item.expenseMinor),
      savings: minorToMajor(netMinor),
      savingsRate: rate,
    };
  });

  const topCategories = topCategoriesAgg.map((row) => ({
    category: row._id,
    amount: minorToMajor(row.totalMinor),
    count: row.count,
    percentage:
      expenseMinor > 0
        ? Number(((row.totalMinor / expenseMinor) * 100).toFixed(1))
        : 0,
  }));

  const netSavingsMinor = incomeMinor - expenseMinor;
  const savingsRate =
    incomeMinor > 0 ? Number(((netSavingsMinor / incomeMinor) * 100).toFixed(1)) : 0;

  return {
    granularity,
    transactionCount: count,
    summary: {
      totalIncome: minorToMajor(incomeMinor),
      totalExpenses: minorToMajor(expenseMinor),
      netSavings: minorToMajor(netSavingsMinor),
      savingsRate,
    },
    spendingSeries,
    topCategories,
  };
}

export async function getCategoryBreakdown(
  userId,
  { startDate, endDate, type = 'expense' } = {}
) {
  const uid = new mongoose.Types.ObjectId(userId);
  const match = {
    userId: uid,
    type: type === 'income' ? 'income' : 'expense',
  };
  const dateFilter = buildDateFilter(startDate, endDate);
  if (dateFilter) match.date = dateFilter;

  const rows = await Transaction.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$category',
        totalMinor: { $sum: '$amountMinor' },
        count: { $sum: 1 },
      },
    },
    { $sort: { totalMinor: -1 } },
  ]);

  const totalMinor = rows.reduce((s, r) => s + r.totalMinor, 0);
  return {
    type: match.type,
    total: minorToMajor(totalMinor),
    categories: rows.map((r) => ({
      category: r._id,
      amount: minorToMajor(r.totalMinor),
      count: r.count,
      percentage:
        totalMinor > 0 ? Number(((r.totalMinor / totalMinor) * 100).toFixed(1)) : 0,
    })),
  };
}

export async function getMonthlyTrends(userId, { startDate, endDate, months = 12 } = {}) {
  const overview = await getAnalyticsOverview(userId, {
    startDate,
    endDate,
    granularity: 'monthly',
  });
  const limitMonths = Math.min(36, Math.max(1, Number(months) || 12));
  return overview.spendingSeries.slice(-limitMonths);
}
