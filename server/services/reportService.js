import PDFDocument from 'pdfkit';
import { Transaction } from '../models/Transaction.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { formatMinorCurrency, minorToMajor } from '../utils/money.js';

function buildQuery(userId, { startDate, endDate, type, category } = {}) {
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
      const s = new Date(startDate);
      if (!Number.isNaN(s.getTime())) filter.date.$gte = s;
    }
    if (endDate) {
      const e = new Date(endDate);
      if (!Number.isNaN(e.getTime())) {
        if (typeof endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(endDate.trim())) {
          e.setUTCHours(23, 59, 59, 999);
        }
        filter.date.$lte = e;
      }
    }
    if (Object.keys(filter.date).length === 0) delete filter.date;
  }
  return filter;
}

function neutralizeFormula(str) {
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvCell(value, { isNumeric = false } = {}) {
  let str = String(value ?? '');
  if (!isNumeric) {
    str = neutralizeFormula(str);
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function generateCsvReport(userId, filters = {}) {
  const query = buildQuery(userId, filters);
  const transactions = await Transaction.find(query).sort({ date: -1, createdAt: -1 });

  const headers = ['Date', 'Category', 'Amount', 'Type', 'Payment Method', 'Description', 'Notes'];
  const rows = [headers.join(',')];

  for (const tx of transactions) {
    const dateStr = new Date(tx.date).toISOString().split('T')[0];
    const line = [
      escapeCsvCell(dateStr),
      escapeCsvCell(tx.category),
      escapeCsvCell(minorToMajor(tx.amountMinor).toFixed(2), { isNumeric: true }),
      escapeCsvCell(tx.type),
      escapeCsvCell(tx.paymentMethod),
      escapeCsvCell(tx.description),
      escapeCsvCell(tx.notes || ''),
    ].join(',');
    rows.push(line);
  }

  return rows.join('\r\n');
}

export async function generatePdfReport(userId, filters = {}) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const query = buildQuery(userId, filters);
  const transactions = await Transaction.find(query).sort({ date: -1, createdAt: -1 });

  let incomeMinor = 0;
  let expenseMinor = 0;
  const categoryTotals = new Map();

  for (const tx of transactions) {
    if (tx.type === 'income') {
      incomeMinor += tx.amountMinor;
    } else {
      expenseMinor += tx.amountMinor;
      categoryTotals.set(
        tx.category,
        (categoryTotals.get(tx.category) || 0) + tx.amountMinor
      );
    }
  }

  const balanceMinor = incomeMinor - expenseMinor;
  const currency = user.currency || 'INR';

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 45, size: 'A4' });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc
      .fontSize(20)
      .fillColor('#0F172A')
      .text('FinPulse — Personal Financial Report', { align: 'left' });
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor('#475569')
      .text(`Account Holder: ${user.name} (${user.email})`)
      .text(
        `Date Range: ${filters.startDate || 'All time'} to ${filters.endDate || 'Present'}`
      )
      .text(`Generated On: ${new Date().toISOString().split('T')[0]} | Currency: ${currency}`);

    doc.moveDown(1);

    // Summary Section
    doc.fontSize(13).fillColor('#0F172A').text('Financial Summary');
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor('#059669')
      .text(`Total Income:   ${formatMinorCurrency(incomeMinor, currency)}`)
      .fillColor('#DC2626')
      .text(`Total Expenses: ${formatMinorCurrency(expenseMinor, currency)}`)
      .fillColor('#0F172A')
      .text(`Net Balance:    ${formatMinorCurrency(balanceMinor, currency)}`)
      .fillColor('#475569')
      .text(`Total Transactions: ${transactions.length}`);

    doc.moveDown(1);

    // Category Breakdown
    doc.fontSize(13).fillColor('#0F172A').text('Expense Category Breakdown');
    doc.moveDown(0.3);
    if (categoryTotals.size === 0) {
      doc.fontSize(10).fillColor('#64748B').text('No expense transactions in this period.');
    } else {
      const sorted = Array.from(categoryTotals.entries()).sort((a, b) => b[1] - a[1]);
      for (const [cat, minor] of sorted) {
        const pct = expenseMinor > 0 ? ((minor / expenseMinor) * 100).toFixed(1) : '0.0';
        doc
          .fontSize(10)
          .fillColor('#334155')
          .text(`• ${cat}: ${formatMinorCurrency(minor, currency)} (${pct}%)`);
      }
    }

    doc.moveDown(1);

    // Transaction History
    doc.fontSize(13).fillColor('#0F172A').text('Transaction History');
    doc.moveDown(0.4);

    if (transactions.length === 0) {
      doc.fontSize(10).fillColor('#64748B').text('No transactions recorded for this period.');
    } else {
      doc
        .fontSize(9)
        .fillColor('#0F172A')
        .text('DATE          TYPE      CATEGORY         AMOUNT           DESCRIPTION');
      doc.moveTo(45, doc.y + 2).lineTo(550, doc.y + 2).stroke('#CBD5E1');
      doc.moveDown(0.4);

      for (const tx of transactions.slice(0, 150)) {
        if (doc.y > 750) {
          doc.addPage();
        }
        const dateStr = new Date(tx.date).toISOString().split('T')[0];
        const typeStr = tx.type.toUpperCase().padEnd(8, ' ');
        const catStr = tx.category.slice(0, 15).padEnd(16, ' ');
        const amtStr = formatMinorCurrency(tx.amountMinor, currency).padEnd(16, ' ');
        const descStr = tx.description.slice(0, 40);
        doc
          .fontSize(8.5)
          .fillColor(tx.type === 'income' ? '#047857' : '#B91C1C')
          .text(`${dateStr}    ${typeStr}  ${catStr} ${amtStr} ${descStr}`);
      }
      if (transactions.length > 150) {
        doc.moveDown(0.5);
        doc
          .fontSize(9)
          .fillColor('#64748B')
          .text(`Showing first 150 of ${transactions.length} transactions. Export CSV for full raw list.`);
      }
    }

    doc.end();
  });
}
