import { apiFetch } from './client';
import { KitchenRating, RatingsSummary } from '../types';

const num = (v: unknown) => Number(v ?? 0);
const avg = (v: unknown): number | null => (v == null || Number.isNaN(Number(v)) ? null : Number(v));

/** GET /restaurants/me/ratings — how customers rated this kitchen's delivered orders. No customer details ever come with it. */
export async function fetchRatings(limit = 50): Promise<{ summary: RatingsSummary; ratings: KitchenRating[]; total: number }> {
  const r = await apiFetch<any>('/restaurants/me/ratings', { query: { limit } });
  const s = r.summary ?? {};
  const d = s.distribution ?? {};
  return {
    summary: {
      average: avg(s.average),
      count: num(s.count),
      distribution: [1, 2, 3, 4, 5].map((star) => num(d[String(star)])),
      last30Average: avg(s.last_30_days?.average),
      last30Count: num(s.last_30_days?.count),
    },
    ratings: (r.ratings ?? []).map((x: any): KitchenRating => ({
      orderId: Number(x.order_id),
      rating: num(x.rating),
      comment: typeof x.comment === 'string' && x.comment.trim() ? x.comment.trim() : null,
      date: String(x.date ?? ''),
    })),
    total: num(r.total),
  };
}
