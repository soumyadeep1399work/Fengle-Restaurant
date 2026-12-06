import { SalesPeriod } from '../types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n: number) => String(n).padStart(2, '0');

/** A local calendar date as YYYY-MM-DD (what the sales API takes). */
export const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export const todayYmd = () => toYmd(new Date());

export function addDays(ymd: string, days: number): string {
  const d = parseYmd(ymd);
  d.setDate(d.getDate() + days);
  return toYmd(d);
}

/** "Mon, 4 Nov 2026" */
export function dayLabel(ymd: string): string {
  const d = parseYmd(ymd);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "Mon 4" — for rows inside a week or month. */
export function shortDayLabel(ymd: string): string {
  const d = parseYmd(ymd);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()}`;
}

/** The heading for a report range: a day, "1 – 7 Nov 2026" for a week, or "November 2026". */
export function periodLabel(period: SalesPeriod, from: string, to: string): string {
  if (period === 'day') return dayLabel(from);
  const a = parseYmd(from);
  const b = parseYmd(to);
  if (period === 'month') return `${MONTHS_LONG[a.getMonth()]} ${a.getFullYear()}`;
  const start = a.getMonth() === b.getMonth() ? `${a.getDate()}` : `${a.getDate()} ${MONTHS[a.getMonth()]}`;
  return `${start} – ${b.getDate()} ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
}

/** "+12%" / "−8%" / "New" / "—" for this figure against the previous period's. */
export function changeText(current: number, previous: number): { text: string; up: boolean | null } {
  if (previous === 0) return current === 0 ? { text: '—', up: null } : { text: 'New', up: true };
  const pct = Math.round(((current - previous) / Math.abs(previous)) * 100);
  if (pct === 0) return { text: '0%', up: null };
  return { text: `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`, up: pct > 0 };
}

export const previousLabel = (period: SalesPeriod) => (period === 'day' ? 'previous day' : period === 'week' ? 'previous week' : 'previous month');

export { MONTHS_LONG, WEEKDAYS };
