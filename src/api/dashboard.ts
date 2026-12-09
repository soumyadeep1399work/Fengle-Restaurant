import { apiFetch } from './client';
import { Dashboard, DashboardDay } from '../types';

const num = (v: unknown) => Number(v ?? 0);
const money = (v: unknown): number | null => (v == null || Number.isNaN(Number(v)) ? null : Number(v));

function day(d: any): DashboardDay {
  return {
    ordersReceived: num(d?.orders_received),
    ordersCompleted: num(d?.orders_completed),
    ordersCancelled: num(d?.orders_cancelled),
    earnings: money(d?.earnings),
    grossSales: money(d?.gross_sales),
  };
}

/** GET /restaurants/me/dashboard — today and yesterday in one call. Money is left out by the server for roles that may not see it. */
export async function fetchDashboard(): Promise<Dashboard> {
  const r = await apiFetch<any>('/restaurants/me/dashboard');
  return { waitingOrders: num(r.waiting_orders), today: day(r.today), yesterday: day(r.yesterday) };
}
