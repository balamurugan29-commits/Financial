import api from './api.js';

export const authApi = {
  csrf: () => api.get('/auth/csrf').then((r) => r.data.data.csrfToken),
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  refresh: () => api.post('/auth/refresh').then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
  forgotPassword: (email) =>
    api.post('/auth/forgot-password', { email }).then((r) => r.data),
  resetPassword: (payload) =>
    api.post('/auth/reset-password', payload).then((r) => r.data),
};

export const transactionApi = {
  list: (params) => api.get('/transactions', { params }).then((r) => r.data.data),
  getById: (id) => api.get(`/transactions/${id}`).then((r) => r.data.data.transaction),
  create: (payload, idempotencyKey) =>
    api
      .post('/transactions', payload, {
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      })
      .then((r) => r.data.data.transaction),
  update: (id, payload) =>
    api.put(`/transactions/${id}`, payload).then((r) => r.data.data.transaction),
  remove: (id) => api.delete(`/transactions/${id}`).then((r) => r.data),
};

export const budgetApi = {
  list: (params) => api.get('/budgets', { params }).then((r) => r.data.data.budgets),
  create: (payload) => api.post('/budgets', payload).then((r) => r.data.data.budget),
  update: (id, payload) =>
    api.put(`/budgets/${id}`, payload).then((r) => r.data.data.budget),
  remove: (id) => api.delete(`/budgets/${id}`).then((r) => r.data),
};

export const dashboardApi = {
  summary: (params) => api.get('/dashboard/summary', { params }).then((r) => r.data.data),
  recent: (limit = 6) =>
    api
      .get('/dashboard/recent-transactions', { params: { limit } })
      .then((r) => r.data.data.transactions),
  charts: (params = {}) =>
    api
      .get('/dashboard/charts', {
        params: typeof params === 'number' ? { months: params } : { months: 6, ...params },
      })
      .then((r) => r.data.data),
};

export const analyticsApi = {
  overview: (params) =>
    api.get('/analytics/overview', { params }).then((r) => r.data.data),
  categoryBreakdown: (params) =>
    api.get('/analytics/category-breakdown', { params }).then((r) => r.data.data),
  monthlyTrends: (params) =>
    api.get('/analytics/monthly-trends', { params }).then((r) => r.data.data.trends),
};

export const userApi = {
  getProfile: () => api.get('/users/profile').then((r) => r.data.data.user),
  updateProfile: (payload) => api.put('/users/profile', payload).then((r) => r.data),
  verifyEmail: (token) =>
    api.post('/users/verify-email', { token }).then((r) => r.data.data.user),
  changePassword: (payload) =>
    api.put('/users/change-password', payload).then((r) => r.data),
  getNotifications: () =>
    api.get('/users/notifications').then((r) => r.data.data.notifications),
  markNotificationRead: (id) =>
    api.put(`/users/notifications/${id}/read`).then((r) => r.data.data.notification),
};

export const reportApi = {
  exportCsv: (params) =>
    api.get('/reports/export/csv', { params, responseType: 'blob' }).then((r) => r.data),
  exportPdf: (params) =>
    api.get('/reports/export/pdf', { params, responseType: 'blob' }).then((r) => r.data),
};
