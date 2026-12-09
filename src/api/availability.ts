import { apiFetch } from './client';
import { mapProfile } from './menu';
import { AvailabilityEvent, RestaurantProfile } from '../types';

/**
 * Closes the kitchen for a set period (it reopens by itself), or cancels a closure with `null`.
 * `until` must be in the future and at most 30 days away. Answers with the refreshed profile.
 */
export async function setClosure(closure: { until: string; from?: string; reason?: string } | null): Promise<RestaurantProfile> {
  const { restaurant } = await apiFetch<{ restaurant: any }>('/restaurants/me/availability', { method: 'PATCH', body: { closure } });
  return mapProfile(restaurant);
}

/** GET /restaurants/me/availability/history — every time the kitchen went online or offline, newest first. */
export async function fetchAvailabilityHistory(limit = 30, offset = 0): Promise<AvailabilityEvent[]> {
  const r = await apiFetch<{ history: any[] }>('/restaurants/me/availability/history', { query: { limit, offset } });
  return (r.history ?? []).map(
    (h): AvailabilityEvent => ({
      id: Number(h.id),
      at: String(h.at ?? ''),
      online: Boolean(h.online),
      source: h.source === 'admin' || h.source === 'closure' ? h.source : 'kitchen',
      by: h.by ? String(h.by) : null,
      note: h.note ? String(h.note) : null,
    })
  );
}
