import * as budgetService from '../services/budgetService.js';

export async function createBudget(req, res, next) {
  try {
    const budget = await budgetService.createBudget(req.userId, req.body);
    res.status(201).json({
      success: true,
      message: 'Budget created successfully',
      data: { budget },
    });
  } catch (err) {
    next(err);
  }
}

export async function getBudgets(req, res, next) {
  try {
    const budgets = await budgetService.listBudgets(req.userId, {
      month: req.query.month,
      year: req.query.year,
      all: req.query.all === 'true',
    });
    res.status(200).json({
      success: true,
      data: { budgets },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateBudget(req, res, next) {
  try {
    const budget = await budgetService.updateBudget(
      req.userId,
      req.params.id,
      req.body
    );
    res.status(200).json({
      success: true,
      message: 'Budget updated successfully',
      data: { budget },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteBudget(req, res, next) {
  try {
    const result = await budgetService.deleteBudget(req.userId, req.params.id);
    res.status(200).json({
      success: true,
      message: 'Budget deleted successfully',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
