import { colors, status } from '../theme';
import { SupportCategory, SupportStatus } from '../types';
import { formatClock, formatFullDate } from './time';

export const SUPPORT_CATEGORIES: { key: SupportCategory; label: string }[] = [
  { key: 'not_receiving_orders', label: 'Not receiving new orders' },
  { key: 'login_problem', label: 'Can’t log in' },
  { key: 'payment_settlement', label: 'Payment or settlement' },
  { key: 'order_cancelled', label: 'Order cancelled wrongly' },
  { key: 'technical', label: 'App or technical problem' },
  { key: 'menu_or_prices', label: 'Menu or prices' },
  { key: 'documents', label: 'Documents' },
  { key: 'other', label: 'Something else' },
];

export const categoryLabel = (c: SupportCategory) => SUPPORT_CATEGORIES.find((x) => x.key === c)?.label ?? 'Something else';

export const statusLabel = (s: SupportStatus) => (s === 'open' ? 'Pending' : s === 'in_progress' ? 'In progress' : 'Resolved');

export function statusColors(s: SupportStatus): { bg: string; fg: string } {
  if (s === 'resolved') return { bg: status.doneBg, fg: status.doneText };
  if (s === 'in_progress') return { bg: colors.primaryTint, fg: colors.primaryMid };
  return { bg: colors.goldChipBg, fg: colors.goldChipText };
}

/** "8 Nov 2026 · 4:12 PM" */
export function stamp(input: string | null | undefined): string {
  const day = formatFullDate(input);
  const clock = formatClock(input);
  return [day, clock].filter(Boolean).join(' · ');
}

export const MAX_ATTACHMENTS = 3;
