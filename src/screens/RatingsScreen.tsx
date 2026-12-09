import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import Button from '../components/Button';
import SubScreen from '../components/SubScreen';
import { fetchRatings } from '../api/ratings';
import { KitchenRating, RatingsSummary } from '../types';
import { usePullRefresh } from '../utils/usePullRefresh';
import { formatFullDate } from '../utils/time';

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 5 - n));
const fixed = (n: number | null) => (n == null ? '—' : n.toFixed(1));

type Filter = 'all' | 1 | 2 | 3 | 4 | 5;
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 5, label: '5★' },
  { key: 4, label: '4★' },
  { key: 3, label: '3★' },
  { key: 2, label: '2★' },
  { key: 1, label: '1★' },
];

/** Ratings & Reviews: the average, the spread, and the latest ratings with comments. Customer details are never shown. */
export default function RatingsScreen({ onBack }: { onBack: () => void }) {
  const [summary, setSummary] = useState<RatingsSummary | null>(null);
  const [ratings, setRatings] = useState<KitchenRating[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    try {
      const r = await fetchRatings();
      setSummary(r.summary);
      setRatings(r.ratings);
      setState('ready');
    } catch {
      setState((s) => (s === 'ready' ? s : 'error'));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pullRefresh = usePullRefresh(load);
  const maxBar = summary ? Math.max(1, ...summary.distribution) : 1;
  const visible = filter === 'all' ? ratings : ratings.filter((r) => r.rating === filter);

  return (
    <SubScreen title="Ratings & Reviews" onBack={onBack}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
        {state === 'loading' && <ActivityIndicator style={styles.state} color={colors.primary} />}
        {state === 'error' && (
          <View style={styles.state}>
            <Text style={styles.stateText}>Couldn’t load your ratings. Check your connection and try again.</Text>
            <Button label="Try again" height={42} onPress={load} style={styles.retry} />
          </View>
        )}

        {state === 'ready' && summary && (
          <>
            <View style={styles.hero}>
              <View style={styles.heroLeft}>
                <Text style={styles.heroValue}>{fixed(summary.average)}</Text>
                <Text style={styles.heroStars}>{summary.average == null ? '☆☆☆☆☆' : stars(Math.round(summary.average))}</Text>
                <Text style={styles.heroSub}>{summary.count === 0 ? 'No ratings yet' : `${summary.count} ${summary.count === 1 ? 'rating' : 'ratings'}`}</Text>
              </View>
              {summary.count > 0 && (
                <View style={styles.bars}>
                  {[5, 4, 3, 2, 1].map((star) => {
                    const n = summary.distribution[star - 1];
                    return (
                      <View key={star} style={styles.barRow}>
                        <Text style={styles.barLabel}>{star}★</Text>
                        <View style={styles.barTrack}>
                          <View style={[styles.barFill, { width: `${(n / maxBar) * 100}%` }]} />
                        </View>
                        <Text style={styles.barCount}>{n}</Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
            {summary.last30Count > 0 && (
              <Text style={styles.last30}>
                {fixed(summary.last30Average)} average over the last 30 days ({summary.last30Count} {summary.last30Count === 1 ? 'rating' : 'ratings'})
              </Text>
            )}

            <Text style={styles.sectionLabel}>Latest reviews</Text>
            {ratings.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
                {FILTERS.map((f) => (
                  <Pressable key={String(f.key)} onPress={() => setFilter(f.key)} style={[styles.chip, f.key === filter && styles.chipOn]}>
                    <Text style={[styles.chipText, f.key === filter && styles.chipTextOn]}>{f.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            {ratings.length === 0 && <Text style={styles.empty}>Ratings appear here after customers rate their delivered orders.</Text>}
            {ratings.length > 0 && visible.length === 0 && <Text style={styles.empty}>No {filter}★ ratings yet.</Text>}
            {visible.map((r) => (
              <View key={r.orderId} style={styles.rating}>
                <View style={styles.ratingTop}>
                  <Text style={[styles.ratingStars, r.rating <= 2 && { color: status.alert }]}>{stars(r.rating)}</Text>
                  <Text style={styles.ratingMeta}>
                    Order #{r.orderId} · {formatFullDate(r.date)}
                  </Text>
                </View>
                {!!r.comment && <Text style={styles.comment}>“{r.comment}”</Text>}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SubScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 120 },
  state: { padding: 28, alignItems: 'center' },
  stateText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.bodyMuted, textAlign: 'center' },
  retry: { marginTop: 12, paddingHorizontal: 24 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  heroLeft: { alignItems: 'center', minWidth: 96 },
  heroValue: { fontFamily: fonts.heading, fontSize: 40, letterSpacing: -1.2, color: colors.primaryMid },
  heroStars: { fontFamily: fonts.bodyExtraBold, fontSize: 16, letterSpacing: 1, color: colors.gold },
  heroSub: { marginTop: 4, fontFamily: fonts.body, fontSize: 12, color: colors.bodyMuted },
  bars: { flex: 1, gap: 6 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 24, fontFamily: fonts.bodyBold, fontSize: 12, color: colors.bodyMuted },
  barTrack: { flex: 1, height: 7, borderRadius: 4, backgroundColor: colors.borderAlt, overflow: 'hidden' },
  barFill: { height: 7, borderRadius: 4, backgroundColor: colors.gold },
  barCount: { width: 26, textAlign: 'right', fontFamily: fonts.bodyBold, fontSize: 12, color: colors.ink },
  last30: { marginTop: 10, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
  sectionLabel: { marginTop: 22, marginBottom: 10, fontFamily: fonts.heading, fontSize: 16, color: colors.ink },
  filters: { gap: 8, paddingBottom: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 99, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  chipOn: { borderColor: colors.primaryMid, backgroundColor: colors.primaryTint },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.body },
  chipTextOn: { color: colors.primaryMid },
  empty: { marginTop: 8, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.mutedLight },
  rating: { marginTop: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  ratingTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ratingStars: { fontFamily: fonts.bodyExtraBold, fontSize: 15, letterSpacing: 1, color: colors.gold },
  ratingMeta: { fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight },
  comment: { marginTop: 6, fontFamily: fonts.body, fontSize: 13.5, lineHeight: 20, color: colors.body },
});
