import { formatPaiseToINR } from './money';
import { Receivable, Repayment, Transaction } from './types';

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildTransactionsCsv(transactions: Transaction[]): string {
  const header = [
    'ID',
    'Date',
    'Purpose',
    'Category',
    'Direction',
    'Amount (INR)',
    'Amount (Paise)',
    'Repayable (INR)',
    'Repayable (Paise)',
    'Source App',
    'Payment Method',
    'Paid By',
    'Merchant',
    'Status',
    'Split Method',
    'Reference',
    'Note',
  ];
  const rows = transactions.map(t => [
    t.id,
    t.transactionAt,
    t.purpose,
    t.categoryName ?? '',
    t.direction,
    formatPaiseToINR(t.amountPaise, { includeSymbol: false, showDecimals: 'always' }),
    t.amountPaise,
    formatPaiseToINR(t.repayableTotalPaise ?? 0, { includeSymbol: false, showDecimals: 'always' }),
    t.repayableTotalPaise ?? 0,
    t.sourceApp,
    t.paymentMethod,
    t.payerType === 'user' ? 'Me' : t.payerName ?? 'Other',
    t.merchant ?? '',
    t.detectionStatus,
    t.splitMethod,
    t.externalReference ?? '',
    t.note ?? '',
  ]);
  return [header, ...rows].map(row => row.map(escapeCsvCell).join(',')).join('\n');
}

export function buildReceivablesCsv(
  receivables: Receivable[],
  repayments: Repayment[],
): string {
  const rHeader = [
    'Record Type',
    'ID',
    'Person',
    'Direction',
    'Purpose',
    'Original / Received (INR)',
    'Original / Received (Paise)',
    'Outstanding (INR)',
    'Outstanding (Paise)',
    'Status / Method',
    'Date',
    'Due Date',
    'Note',
  ];
  const receivableRows = receivables.map(r => [
    'receivable',
    r.id,
    r.personName ?? '',
    r.direction,
    r.purpose ?? '',
    formatPaiseToINR(r.originalAmountPaise, { includeSymbol: false, showDecimals: 'always' }),
    r.originalAmountPaise,
    formatPaiseToINR(r.outstandingAmountPaise, { includeSymbol: false, showDecimals: 'always' }),
    r.outstandingAmountPaise,
    r.status,
    r.transactionAt ?? r.createdAt,
    r.dueDate ?? '',
    '',
  ]);
  const repaymentRows = repayments.map(rep => [
    'repayment',
    rep.id,
    rep.personName ?? '',
    rep.direction,
    'Settlement',
    formatPaiseToINR(rep.amountPaise, { includeSymbol: false, showDecimals: 'always' }),
    rep.amountPaise,
    '0.00',
    0,
    rep.paymentMethod,
    rep.receivedAt,
    '',
    rep.note ?? '',
  ]);
  return [rHeader, ...receivableRows, ...repaymentRows]
    .map(row => row.map(escapeCsvCell).join(','))
    .join('\n');
}
