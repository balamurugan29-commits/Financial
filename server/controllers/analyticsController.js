import * as analyticsService from '../services/analyticsService.js';

export async function getSummary(req, res, next) {
  try {
    const summary = await analyticsService.getDashboardSummary(req.userId);
    res.status(200).json({
      success: true,
      data: summary,
    });
  } catch (err) {
    next(err);
  }
}

export async function getRecentTransactions(req, res, next) {
  try {
    const transactions = await analyticsService.getRecentTransactions(
      req.userId,
      req.query.limit
    );
    res.status(200).json({
      success: true,
      data: { transactions },
    });
  } catch (err) {
    next(err);
  }
}

export async function getCharts(req, res, next) {
  try {
    const charts = await analyticsService.getDashboardCharts(
      req.userId,
      req.query.months
    );
    res.status(200).json({
      success: true,
      data: charts,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAnalyticsOverview(req, res, next) {
  try {
    const overview = await analyticsService.getAnalyticsOverview(req.userId, req.query);
    res.status(200).json({
      success: true,
      data: overview,
    });
  } catch (err) {
    next(err);
  }
}

export async function getCategoryBreakdown(req, res, next) {
  try {
    const breakdown = await analyticsService.getCategoryBreakdown(req.userId, req.query);
    res.status(200).json({
      success: true,
      data: breakdown,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMonthlyTrends(req, res, next) {
  try {
    const trends = await analyticsService.getMonthlyTrends(req.userId, req.query);
    res.status(200).json({
      success: true,
      data: { trends },
    });
  } catch (err) {
    next(err);
  }
}
