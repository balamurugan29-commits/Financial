import mongoose from 'mongoose';
import { Budget } from '../models/Budget.js';
import { Notification } from '../models/Notification.js';
import { Transaction } from '../models/Transaction.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { BUDGET_THRESHOLDS } from '../utils/constants.js';
import { formatMinorCurrency, majorToMinor, minorToMajor } from '../utils/money.js';

export function getMonthRangeUtc(month, year) {
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  return { start, end };
}

export function getAlertLevel(utilization) {
  if (utilization >= BUDGET_THRESHOLDS.EXCEEDED) return 'exceeded';
  if (utilization >= BUDGET_THRESHOLDS.HIGH_WARNING) return 'high_warning';
  if (utilization >= BUDGET_THRESHOLDS.WARNING) return 'warning';
  return 'normal';
}

function enrichBudget(budgetDoc, spentMinor) {
  const limitMinor = budgetDoc.limitMinor;
  const remainingMinor = limitMinor - spentMinor;
  const utilization =
    limitMinor > 0 ? Number(((spentMinor / limitMinor) * 100).toFixed(1)) : 0;
  const alertLevel = getAlertLevel(utilization);

  return {
    id: budgetDoc._id.toString(),
    category: budgetDoc.category,
    month: budgetDoc.month,
    year: budgetDoc.year,
    limit: minorToMajor(limitMinor),
    limitMinor,
    spent: minorToMajor(spentMinor),
    spentMinor,
    remaining: minorToMajor(remainingMinor),
    remainingMinor,
    utilization,
    alertLevel,
    createdAt: budgetDoc.createdAt,
    updatedAt: budgetDoc.updatedAt,
  };
}

async function computeSpentForBudget(userId, category, month, year) {
  const { start, end } = getMonthRangeUtc(month, year);
  const match = {
    userId: new mongoose.Types.ObjectId(userId),
    type: 'expense',
    date: { $gte: start, $lt: end },
  };
  if (category !== 'Overall') {
    match.category = category;
  }

  const [agg] = await Transaction.aggregate([
    { $match: match },
    { $group: { _id: null, totalMinor: { $sum: '$amountMinor' } } },
  ]);

  return agg?.totalMinor || 0;
}

export async function createBudget(userId, { category, limit, month, year }) {
  const limitMinor = majorToMinor(limit);
  const existing = await Budget.findOne({ userId, category, month, year });
  if (existing) {
    throw new ApiError(
      409,
      `A budget for ${category} (${month}/${year}) already exists`
    );
  }

  const budget = await Budget.create({
    userId,
    category,
    limitMinor,
    month,
    year,
  });

  const spentMinor = await computeSpentForBudget(userId, category, month, year);
  return enrichBudget(budget, spentMinor);
}

export async function listBudgets(userId, { month, year, all } = {}) {
  const query = { userId };
  if (!all) {
    const now = new Date();
    query.month = month ? Number(month) : now.getUTCMonth() + 1;
    query.year = year ? Number(year) : now.getUTCFullYear();
  }

  const budgets = await Budget.find(query).sort({ year: -1, month: -1, category: 1 });
  if (budgets.length === 0) {
    return [];
  }

  // Group periods to aggregate spending efficiently
  const periods = new Map();
  for (const b of budgets) {
    const key = `${b.year}-${b.month}`;
    if (!periods.has(key)) {
      periods.set(key, { month: b.month, year: b.year });
    }
  }

  const spentLookup = new Map();
  for (const { month: m, year: y } of periods.values()) {
    const { start, end } = getMonthRangeUtc(m, y);
    const rows = await Transaction.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          type: 'expense',
          date: { $gte: start, $lt: end },
        },
      },
      {
        $group: {
          _id: '$category',
          totalMinor: { $sum: '$amountMinor' },
        },
      },
    ]);

    let overallMinor = 0;
    for (const row of rows) {
      overallMinor += row.totalMinor;
      spentLookup.set(`${y}-${m}-${row._id}`, row.totalMinor);
    }
    spentLookup.set(`${y}-${m}-Overall`, overallMinor);
  }

  return budgets.map((b) => {
    const spentMinor = spentLookup.get(`${b.year}-${b.month}-${b.category}`) || 0;
    return enrichBudget(b, spentMinor);
  });
}

export async function updateBudget(userId, budgetId, updates) {
  const budget = await Budget.findOne({ _id: budgetId, userId });
  if (!budget) {
    throw new ApiError(404, 'Budget not found');
  }

  const nextCategory = updates.category ?? budget.category;
  const nextMonth = updates.month ?? budget.month;
  const nextYear = updates.year ?? budget.year;

  if (
    nextCategory !== budget.category ||
    nextMonth !== budget.month ||
    nextYear !== budget.year
  ) {
    const duplicate = await Budget.findOne({
      userId,
      category: nextCategory,
      month: nextMonth,
      year: nextYear,
      _id: { $ne: budget._id },
    });
    if (duplicate) {
      throw new ApiError(
        409,
        `A budget for ${nextCategory} (${nextMonth}/${nextYear}) already exists`
      );
    }
  }

  budget.category = nextCategory;
  budget.month = nextMonth;
  budget.year = nextYear;
  if (updates.limit !== undefined) {
    budget.limitMinor = majorToMinor(updates.limit);
  }

  await budget.save();
  const spentMinor = await computeSpentForBudget(
    userId,
    budget.category,
    budget.month,
    budget.year
  );
  return enrichBudget(budget, spentMinor);
}

export async function deleteBudget(userId, budgetId) {
  const deleted = await Budget.findOneAndDelete({ _id: budgetId, userId });
  if (!deleted) {
    throw new ApiError(404, 'Budget not found');
  }
  return { id: deleted._id.toString() };
}

export async function evaluateBudgetAlertsForTransaction(userId, category, date) {
  const user = await User.findById(userId);
  if (!user || !user.notifications?.budgetAlerts) return;

  const d = new Date(date);
  const month = d.getUTCMonth() + 1;
  const year = d.getUTCFullYear();

  const matchingBudgets = await Budget.find({
    userId,
    month,
    year,
    category: { $in: [category, 'Overall'] },
  });

  for (const b of matchingBudgets) {
    const spentMinor = await computeSpentForBudget(userId, b.category, month, year);
    const utilization =
      b.limitMinor > 0 ? Number(((spentMinor / b.limitMinor) * 100).toFixed(1)) : 0;
    const alertLevel = getAlertLevel(utilization);
    if (alertLevel === 'normal') continue;

    const typeMap = {
      warning: 'budget_warning',
      high_warning: 'budget_high_warning',
      exceeded: 'budget_exceeded',
    };
    const titleMap = {
      warning: `${b.category} budget at ${utilization}%`,
      high_warning: `High alert: ${b.category} budget at ${utilization}%`,
      exceeded: `Budget exceeded: ${b.category} (${utilization}%)`,
    };

    const spentStr = formatMinorCurrency(spentMinor, user.currency);
    const limitStr = formatMinorCurrency(b.limitMinor, user.currency);

    await Notification.create({
      userId,
      type: typeMap[alertLevel],
      title: titleMap[alertLevel],
      message: `You have spent ${spentStr} out of your ${limitStr} ${b.category} budget for ${month}/${year}.`,
      metadata: {
        budgetId: b._id.toString(),
        category: b.category,
        month,
        year,
        utilization,
      },
    });
  }
}
