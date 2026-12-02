# FinPulse — Personal Finance Tracker

A production-quality full-stack Personal Finance Tracker built with **React, Vite, Tailwind CSS, Node.js, Express, and MongoDB**. FinPulse enables users to securely manage income and expenses, track monthly and category-specific budgets with threshold alerts, analyze spending trends through interactive charts, and export CSV and PDF financial reports.

---

## Key Features

- **Secure Authentication & Session Management**
  - Registration, Login, Logout, Forgot Password, and Reset Password flows
  - `bcryptjs` password hashing (12 salt rounds)
  - Short-lived JWT access tokens held in memory (never stored in `localStorage`)
  - Rotating `HttpOnly`, `SameSite`, `Secure` (production) refresh-token cookies backed by MongoDB `RefreshToken` records
  - Strict user-level authorization & rate limiting on auth endpoints
- **Financial Dashboard**
  - 6 live summary KPI cards: Total Income, Total Expenses, Current Balance, Total Savings, Monthly Budget, and Savings Rate
  - 4 interactive Recharts visualizations: Expense by Category (Pie), Monthly Income vs Expenses (Bar), Balance Trends (Line), and Financial Growth (Area)
  - Monthly spending comparison, budget utilization gauge, highest spending category, savings progress, and recent transactions
- **Transaction Management (Full CRUD)**
  - Income (`Salary`, `Freelancing`, `Business`, `Investments`, `Other income`) & Expense (`Food`, `Shopping`, `Rent`, `Transport`, `Entertainment`, `Education`, `Healthcare`, `Bills`, `Travel`, `Other expenses`) categories
  - Payment method, date, description, and optional notes
  - Integer minor-unit storage (`amountMinor`) to eliminate floating-point arithmetic errors
  - Live search, type/category/date-range filtering, sorting by date or amount, pagination, detail view, and delete confirmation dialog
- **Budget Management & Alerts**
  - Monthly overall and category-specific budgets with duplicate-period prevention
  - Real-time calculation of spent amount, remaining budget, and utilization percentage
  - Visual progress bars and automatic alert thresholds at **70%** (Warning), **90%** (High Warning), and **100%** (Budget Exceeded)
- **Analytics & Financial Reports**
  - Daily, Weekly, Monthly, and Yearly spending analysis with custom date ranges
  - Category-wise expense breakdown, savings trends, and period tables
  - Custom date-range **CSV** and **PDF** report export (strictly scoped to the authenticated user)
- **Profile & Settings**
  - Update name, update email with verification token flow, change password
  - Preferred currency formatting (`INR ₹`, `USD $`, `EUR €`, `GBP £`) without silently altering historical amounts
  - Date format (`DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`), Light/Dark/System theme, and notification preferences

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite, Tailwind CSS, React Router, Axios, React Hook Form, Zod, Recharts, React Hot Toast, Lucide React |
| **Backend** | Node.js, Express.js, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, Zod, Helmet, CORS, Express Rate Limit, PDFKit, Nodemailer |
| **Database** | MongoDB Atlas (Production) / MongoDB Memory Server (Local Dev fallback & Testing) |
| **Testing** | Vitest, Supertest, React Testing Library, jsdom |

---

## Architecture & Folder Structure

The backend follows a layered MVC architecture (`routes` → `middleware` → `controllers` → `services` → `models`), keeping validation, business logic, and persistence cleanly separated.

```text
personal-finance-tracker/
├── client/
│   ├── vercel.json
│   ├── .env.example
│   └── src/
│       ├── __tests__/
│       ├── components/
│       │   ├── budgets/
│       │   ├── charts/
│       │   ├── common/
│       │   ├── dashboard/
│       │   ├── layout/
│       │   └── transactions/
│       ├── context/
│       ├── pages/
│       ├── routes/
│       ├── services/
│       ├── utils/
│       ├── validations/
│       ├── App.jsx
│       └── main.jsx
├── server/
│   ├── .env.example
│   ├── app.js
│   ├── server.js
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── tests/
│   ├── utils/
│   └── validations/
├── render.yaml
├── package.json
└── README.md
```

---

## Installation & Local Setup

### Prerequisites
- **Node.js** `>= 20.0.0`
- **npm** `>= 10.0.0`
- **MongoDB Atlas** connection string (optional for local development — if `MONGODB_URI` is omitted in development, the server automatically starts a local `mongodb-memory-server` instance)

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Variables
Copy the example env files:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

#### `server/.env`
```env
PORT=5001
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/personal_finance_tracker?retryWrites=true&w=majority
JWT_ACCESS_SECRET=your_long_random_access_secret
JWT_REFRESH_SECRET=your_long_random_refresh_secret
CLIENT_URL=http://localhost:5173
NODE_ENV=development
EMAIL_HOST=
EMAIL_PORT=587
EMAIL_USER=
EMAIL_PASSWORD=
EMAIL_FROM=FinPulse <no-reply@finpulse.app>
```

#### `client/.env`
```env
VITE_API_URL=http://localhost:5001/api
```
> When running locally with Vite dev server, `/api` requests are automatically proxied to `http://localhost:5001` via `client/vite.config.js`.

### 3. Run the Application
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5001/api/health`

---

## MongoDB Atlas Configuration

1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Under **Database Access**, create a database user with `readWrite` privileges.
3. Under **Network Access**, add your server IP allowlist (or `0.0.0.0/0` for Render/Railway dynamic egress IPs).
4. Copy the connection string into `MONGODB_URI` in `server/.env` (or your hosting provider's environment settings).

---

## API Documentation

All private endpoints require `Authorization: Bearer <accessToken>` header. Responses follow `{ success: boolean, message?: string, data?: ... }`.

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register user, set refresh cookie, return user + accessToken
- `POST /api/auth/login` — Authenticate user, set refresh cookie, return user + accessToken
- `POST /api/auth/refresh` — Validate HttpOnly refresh cookie, rotate token, return new accessToken
- `POST /api/auth/logout` — Revoke refresh token and clear cookie
- `POST /api/auth/forgot-password` — Generate time-limited reset token and send email
- `POST /api/auth/reset-password` — Reset password using token and revoke active sessions
- `GET /api/auth/me` — Get current authenticated user

### Transactions (`/api/transactions`)
- `POST /api/transactions` — Create income or expense transaction
- `GET /api/transactions` — List with `search`, `type`, `category`, `startDate`, `endDate`, `sortBy`, `sortOrder`, `page`, `limit`
- `GET /api/transactions/:id` — Get single transaction (owner-only)
- `PUT /api/transactions/:id` — Update transaction (owner-only)
- `DELETE /api/transactions/:id` — Delete transaction (owner-only)

### Budgets (`/api/budgets`)
- `POST /api/budgets` — Create monthly overall or category budget (unique per user/category/month/year)
- `GET /api/budgets` — List budgets with real-time `spent`, `remaining`, `utilization`, and `alertLevel`
- `PUT /api/budgets/:id` — Update budget limit or period
- `DELETE /api/budgets/:id` — Delete budget

### Dashboard & Analytics (`/api/dashboard`, `/api/analytics`)
- `GET /api/dashboard/summary` — Income, expenses, balance, savings, budget utilization, savings rate, top category
- `GET /api/dashboard/recent-transactions` — Latest transactions
- `GET /api/dashboard/charts` — Expense pie, monthly bar, balance line, and cumulative growth area data
- `GET /api/analytics/overview` — Aggregated series (`daily` | `weekly` | `monthly` | `yearly`) + top categories
- `GET /api/analytics/category-breakdown` — Category distribution for a date range
- `GET /api/analytics/monthly-trends` — Monthly cash-flow & savings trends

### Users & Reports (`/api/users`, `/api/reports`)
- `GET /api/users/profile` — Get user profile
- `PUT /api/users/profile` — Update name, email (initiates verification), currency, dateFormat, theme, notifications
- `POST /api/users/verify-email` — Confirm pending email change with verification token
- `PUT /api/users/change-password` — Change password with current password check
- `GET /api/users/notifications` — List budget threshold alerts
- `PUT /api/users/notifications/:id/read` — Mark alert as read
- `GET /api/reports/export/csv` — Download filtered CSV statement
- `GET /api/reports/export/pdf` — Download formatted PDF financial report

---

## Testing

Run all backend API integration tests and frontend Vitest + React Testing Library tests:

```bash
npm test
```

Run individually:
```bash
npm run test:server
npm run test:client
```

Build frontend for production:
```bash
npm run build
```

---

## Deployment Guide

### Backend (Render / Railway)
1. Push the repository to GitHub.
2. Connect the repository to **Render** (using `render.yaml` included at repo root) or **Railway** with root directory `server`.
3. Configure production environment variables (`PORT`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CLIENT_URL`, `NODE_ENV=production`, `EMAIL_*`).
4. Verify `GET https://<your-api-domain>/api/health` returns `200 OK`.

### Frontend (Vercel)
1. Import the repository into **Vercel** and set the **Root Directory** to `client`.
2. Build Command: `npm run build` | Output Directory: `dist`.
3. Add environment variable: `VITE_API_URL=https://<your-api-domain>/api`.
4. `client/vercel.json` handles client-side SPA routing automatically.
5. Add your deployed Vercel URL to `CLIENT_URL` on the backend for CORS and secure cookie support.

---

## Future Enhancements
- Recurring transaction schedules (monthly rent, subscriptions, salary auto-logging)
- Optional live FX exchange-rate API integration for multi-currency conversion
- Bank statement CSV/OFX import wizard with smart category auto-tagging
- Shared household workspaces with role-based permissions
