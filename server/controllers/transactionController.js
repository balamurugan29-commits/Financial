import * as transactionService from '../services/transactionService.js';

export async function createTransaction(req, res, next) {
  try {
    const idempotencyKey = req.get('idempotency-key') || null;
    const { transaction, replayed } = await transactionService.createTransaction(
      req.userId,
      req.body,
      idempotencyKey
    );
    res.status(replayed ? 200 : 201).json({
      success: true,
      message: replayed
        ? 'Duplicate request detected; returning existing transaction'
        : 'Transaction created successfully',
      data: { transaction, replayed },
    });
  } catch (err) {
    next(err);
  }
}

export async function getTransactions(req, res, next) {
  try {
    const result = await transactionService.listTransactions(req.userId, req.query);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getTransactionById(req, res, next) {
  try {
    const transaction = await transactionService.getTransactionById(
      req.userId,
      req.params.id
    );
    res.status(200).json({
      success: true,
      data: { transaction },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateTransaction(req, res, next) {
  try {
    const transaction = await transactionService.updateTransaction(
      req.userId,
      req.params.id,
      req.body
    );
    res.status(200).json({
      success: true,
      message: 'Transaction updated successfully',
      data: { transaction },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteTransaction(req, res, next) {
  try {
    const result = await transactionService.deleteTransaction(req.userId, req.params.id);
    res.status(200).json({
      success: true,
      message: 'Transaction deleted successfully',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
