import { apiFetch } from './client';
import { AppNotification } from '../types';

function map(n: any): AppNotification {
  return {
    id: Number(n.id),
    type: String(n.type ?? ''),
    title: String(n.title ?? ''),
    body: String(n.body ?? ''),
    data: n.data && typeof n.data === 'object' ? n.data : {},
    createdAt: String(n.created_at ?? ''),
    readAt: n.read_at ?? null,
  };
}

/** GET /restaurants/me/notifications — the pushes sent to this person in the last 30 days, newest first. */
export async function fetchNotifications(limit = 30, before?: string | null): Promise<{ notifications: AppNotification[]; unread: number; nextBefore: string | null }> {
  const r = await apiFetch<any>('/restaurants/me/notifications', { query: { limit, before: before ?? undefined } });
  return {
    notifications: (r.notifications ?? []).map(map),
    unread: Number(r.unread_count ?? 0),
    nextBefore: r.next_before == null ? null : String(r.next_before),
  };
}

/** Marks the given notifications (or all of them) as read; answers with the new unread count. */
export async function markNotificationsRead(ids?: number[]): Promise<number> {
  const r = await apiFetch<{ unread_count?: number }>('/restaurants/me/notifications/read', { method: 'POST', body: ids && ids.length ? { ids } : {} });
  return Number(r.unread_count ?? 0);
}
