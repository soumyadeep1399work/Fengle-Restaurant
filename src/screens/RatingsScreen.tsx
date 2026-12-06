import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import Button from '../components/Button';
import { fetchRatings } from '../api/ratings';
import { KitchenRating, RatingsSummary } from '../types';
import { usePullRefresh } from '../utils/usePullRefresh';
import { formatFullDate } from '../utils/time';

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 5 - n));
const fixed = (n: number | null) => (n == null ? '—' : n.toFixed(1));

/** How customers rated this kitchen's delivered orders: the average, the spread, and the latest ratings with comments. */
export default function RatingsScreen({ onBack }: { onBack: () => void }) {
  const [summary, setSummary] = useState<RatingsSummary | null>(null);
  const [ratings, setRatings] = useState<KitchenRating[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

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

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  const pullRefresh = usePullRefresh(load);
  const maxBar = summary ? Math.max(1, ...summary.distribution) : 1;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
      <Pressable onPress={onBack} hitSlop={10} style={styles.back}>
        <Text style={styles.backText}>‹ Back</Text>
      </Pressable>
      <Text style={styles.title}>My ratings</Text>
      <Text style={styles.subtitle}>How customers rated the food from your kitchen. Customer details are never shown.</Text>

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
            <Text style={styles.heroValue}>{fixed(summary.average)}</Text>
            <View style={styles.flex}>
              <Text style={styles.heroStars}>{summary.average == null ? '☆☆☆☆☆' : stars(Math.round(summary.average))}</Text>
              <Text style={styles.heroSub}>
                {summary.count === 0 ? 'No ratings yet' : `${summary.count} ${summary.count === 1 ? 'rating' : 'ratings'}`}
                {summary.last30Count > 0 ? ` · ${fixed(summary.last30Average)} over the last 30 days (${summary.last30Count})` : ''}
              </Text>
            </View>
          </View>

          {summary.count > 0 && (
            <View style={styles.card}>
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

          <Text style={styles.sectionLabel}>Latest ratings</Text>
          {ratings.length === 0 && <Text style={styles.empty}>Ratings appear here after customers rate their delivered orders.</Text>}
          {ratings.map((r) => (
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
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 120 },
  back: { alignSelf: 'flex-start', paddingVertical: 4, marginBottom: 6 },
  backText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.primaryMid },
  title: { fontFamily: fonts.heading, fontSize: 22, letterSpacing: -0.5, color: colors.ink },
  subtitle: { marginTop: 8, fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.bodyMuted },
  state: { padding: 28, alignItems: 'center' },
  stateText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.bodyMuted, textAlign: 'center' },
  retry: { marginTop: 12, paddingHorizontal: 24 },
  hero: { marginTop: 18, flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18, borderRadius: 16, backgroundColor: colors.primaryTint },
  heroValue: { fontFamily: fonts.heading, fontSize: 42, letterSpacing: -1.2, color: colors.primaryMid },
  heroStars: { fontFamily: fonts.bodyExtraBold, fontSize: 20, letterSpacing: 2, color: colors.gold },
  heroSub: { marginTop: 4, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
  card: { marginTop: 14, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surfaceAlt, gap: 8 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barLabel: { width: 26, fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.bodyMuted },
  barTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.borderAlt, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: colors.gold },
  barCount: { width: 30, textAlign: 'right', fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.ink },
  sectionLabel: { marginTop: 24, marginBottom: 8, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight },
  empty: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.mutedLight },
  rating: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  ratingTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ratingStars: { fontFamily: fonts.bodyExtraBold, fontSize: 15, letterSpacing: 1, color: colors.gold },
  ratingMeta: { fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight },
  comment: { marginTop: 6, fontFamily: fonts.body, fontSize: 13.5, lineHeight: 20, color: colors.body },
});
