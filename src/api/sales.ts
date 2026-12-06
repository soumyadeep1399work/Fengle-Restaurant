import { apiFetch } from './client';
import { DownloadFormat, DownloadKind, Payouts, SalesDay, SalesFigures, SalesPeriod, SalesReport } from '../types';

// Money columns can arrive as decimal strings.
const num = (v: unknown) => Number(v ?? 0);

function mapFigures(f: any): SalesFigures {
  return {
    ordersReceived: num(f?.orders_received),
    ordersCompleted: num(f?.orders_completed),
    ordersCancelled: num(f?.orders_cancelled),
    grossSales: num(f?.gross_sales),
    cancelledValue: num(f?.cancelled_value),
    refundedValue: num(f?.refunded_value),
    earnings: num(f?.earnings),
    adjustments: num(f?.adjustments),
    netPayable: num(f?.net_payable),
  };
}

/** GET /restaurants/me/sales — the totals for the day / week / month containing `date` (YYYY-MM-DD), the previous one, and each day. */
export async function fetchSales(period: SalesPeriod, date: string): Promise<SalesReport> {
  const r = await apiFetch<any>('/restaurants/me/sales', { query: { period, date } });
  return {
    period,
    from: String(r.range?.from ?? date),
    to: String(r.range?.to ?? date),
    previousFrom: String(r.previous_range?.from ?? ''),
    previousTo: String(r.previous_range?.to ?? ''),
    summary: mapFigures(r.summary),
    previous: mapFigures(r.previous),
    days: (r.days ?? []).map((d: any): SalesDay => ({ date: String(d.date), ...mapFigures(d) })),
  };
}

/** GET /restaurants/me/payouts — what the kitchen has earned, been paid and is still owed, plus the payment and adjustment history. */
export async function fetchPayouts(): Promise<Payouts> {
  const r = await apiFetch<any>('/restaurants/me/payouts', { query: { limit: 100 } });
  const s = r.summary ?? {};
  return {
    totalSales: num(s.total_sales),
    totalEarned: num(s.total_earned),
    totalAdjustments: num(s.total_adjustments),
    totalPayable: num(s.total_payable),
    totalPaid: num(s.total_paid),
    pending: num(s.pending),
    status: s.status === 'settled' || s.status === 'advance' ? s.status : 'due',
    lastPaymentAt: s.last_payment_at ?? null,
    payments: (r.payments ?? []).map((p: any) => ({
      id: Number(p.id),
      paidAt: String(p.paid_at ?? ''),
      amount: num(p.amount),
      method: String(p.method ?? 'bank_transfer'),
      reference: p.reference ? String(p.reference) : null,
      notes: p.notes ? String(p.notes) : null,
      status: String(p.status ?? 'paid'),
    })),
    adjustments: (r.adjustments ?? []).map((a: any) => ({
      id: Number(a.id),
      createdAt: String(a.created_at ?? ''),
      amount: num(a.amount),
      reason: String(a.reason ?? ''),
      orderId: a.order_id == null ? null : Number(a.order_id),
    })),
  };
}

export interface DownloadRequest {
  kind: DownloadKind;
  format: DownloadFormat;
  period?: SalesPeriod;
  date?: string;
  from?: string;
  to?: string;
  paymentId?: number;
}

/**
 * POST /restaurants/me/downloads — asks for a PDF or Excel (CSV) file and gets back a short-lived signed link the phone's
 * browser can open without any login header (so the app needs no file-handling add-on).
 */
export async function requestDownload(req: DownloadRequest): Promise<{ url: string; filename: string }> {
  const r = await apiFetch<{ url: string; filename?: string }>('/restaurants/me/downloads', {
    method: 'POST',
    body: {
      kind: req.kind,
      format: req.format,
      ...(req.period ? { period: req.period } : {}),
      ...(req.date ? { date: req.date } : {}),
      ...(req.from ? { from: req.from } : {}),
      ...(req.to ? { to: req.to } : {}),
      ...(req.paymentId ? { payment_id: req.paymentId } : {}),
    },
    timeoutMs: 30000,
  });
  return { url: r.url, filename: r.filename ?? 'statement' };
}
