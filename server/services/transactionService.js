import { Transaction } from '../models/Transaction.js';
import { ApiError } from '../utils/ApiError.js';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../utils/constants.js';
import { majorToMinor } from '../utils/money.js';
import { evaluateBudgetAlertsForTransaction } from './budgetService.js';

export async function createTransaction(userId, payload) {
  const amountMinor = majorToMinor(payload.amount);

  const tx = await Transaction.create({
    userId,
    type: payload.type,
    amountMinor,
    category: payload.category,
    description: payload.description,
    date: payload.date,
    paymentMethod: payload.paymentMethod || 'Card',
    notes: payload.notes || '',
  });

  if (tx.type === 'expense') {
    await evaluateBudgetAlertsForTransaction(userId, tx.category, tx.date);
  }

  return tx.toJSON();
}

export async function listTransactions(userId, queryParams = {}) {
  const {
    search = '',
    type,
    category,
    startDate,
    endDate,
    sortBy = 'date',
    sortOrder = 'desc',
    page = 1,
    limit = 10,
  } = queryParams;

  const filter = { userId };

  if (type === 'income' || type === 'expense') {
    filter.type = type;
  }

  if (category && category !== 'all') {
    filter.category = category;
  }

  if (startDate || endDate) {
    filter.date = {};
    if (startDate) {
      const start = new Date(startDate);
      if (!Number.isNaN(start.getTime())) {
        filter.date.$gte = start;
      }
    }
    if (endDate) {
      const end = new Date(endDate);
      if (!Number.isNaN(end.getTime())) {
        // Include entire end date day if date-only string provided
        if (typeof endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(endDate.trim())) {
          end.setUTCHours(23, 59, 59, 999);
        }
        filter.date.$lte = end;
      }
    }
    if (Object.keys(filter.date).length === 0) {
      delete filter.date;
    }
  }

  if (search && typeof search === 'string' && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ description: regex }, { category: regex }, { notes: regex }];
  }

  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 10));
  const skip = (safePage - 1) * safeLimit;

  const sortField = sortBy === 'amount' ? 'amountMinor' : 'date';
  const direction = sortOrder === 'asc' ? 1 : -1;
  const sort = { [sortField]: direction, createdAt: -1 };

  const [docs, total] = await Promise.all([
    Transaction.find(filter).sort(sort).skip(skip).limit(safeLimit),
    Transaction.countDocuments(filter),
  ]);

  return {
    transactions: docs.map((d) => d.toJSON()),
    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function getTransactionById(userId, transactionId) {
  const tx = await Transaction.findOne({ _id: transactionId, userId });
  if (!tx) {
    throw new ApiError(404, 'Transaction not found');
  }
  return tx.toJSON();
}

export async function updateTransaction(userId, transactionId, updates) {
  const tx = await Transaction.findOne({ _id: transactionId, userId });
  if (!tx) {
    throw new ApiError(404, 'Transaction not found');
  }

  const nextType = updates.type ?? tx.type;
  const nextCategory = updates.category ?? tx.category;
  const validCategories =
    nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  if (!validCategories.includes(nextCategory)) {
    throw new ApiError(
      400,
      `Category "${nextCategory}" is invalid for ${nextType} transactions`
    );
  }

  tx.type = nextType;
  tx.category = nextCategory;
  if (updates.amount !== undefined) {
    tx.amountMinor = majorToMinor(updates.amount);
  }
  if (updates.description !== undefined) tx.description = updates.description;
  if (updates.date !== undefined) tx.date = updates.date;
  if (updates.paymentMethod !== undefined) tx.paymentMethod = updates.paymentMethod;
  if (updates.notes !== undefined) tx.notes = updates.notes;

  await tx.save();

  if (tx.type === 'expense') {
    await evaluateBudgetAlertsForTransaction(userId, tx.category, tx.date);
  }

  return tx.toJSON();
}

export async function deleteTransaction(userId, transactionId) {
  const deleted = await Transaction.findOneAndDelete({ _id: transactionId, userId });
  if (!deleted) {
    throw new ApiError(404, 'Transaction not found');
  }
  return { id: deleted._id.toString() };
}
