import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import AppIcon from '../components/AppIcon';
import SubScreen from '../components/SubScreen';
import { fetchNotifications, markNotificationsRead } from '../api/notifications';
import { AppNotification } from '../types';
import { formatClock, formatDay } from '../utils/time';
import { usePullRefresh } from '../utils/usePullRefresh';

/** The alerts sent to this person in the last 30 days (new orders, rider arrivals…). Opening one marks it read. */
export default function NotificationsScreen({
  onBack,
  onOpenOrder,
  onUnreadChange,
}: {
  onBack: () => void;
  onOpenOrder: (orderId: number) => void;
  onUnreadChange: (unread: number) => void;
}) {
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [more, setMore] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetchNotifications(30);
      setItems(r.notifications);
      setUnread(r.unread);
      setNext(r.nextBefore);
      onUnreadChange(r.unread);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t load your notifications.');
    }
  }, [onUnreadChange]);

  useEffect(() => {
    load();
  }, [load]);

  const pullRefresh = usePullRefresh(load);

  async function loadMore() {
    if (!next || more) return;
    setMore(true);
    try {
      const r = await fetchNotifications(30, next);
      setItems((list) => [...(list ?? []), ...r.notifications]);
      setNext(r.nextBefore);
    } catch {
      /* the button stays; try again */
    } finally {
      setMore(false);
    }
  }

  async function markAll() {
    try {
      const left = await markNotificationsRead();
      setItems((list) => list?.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })) ?? list);
      setUnread(left);
      onUnreadChange(left);
    } catch {
      /* stays unread */
    }
  }

  async function open(n: AppNotification) {
    const orderId = Number(n.data?.orderId);
    if (!n.readAt) {
      setItems((list) => list?.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)) ?? list);
      markNotificationsRead([n.id])
        .then((left) => {
          setUnread(left);
          onUnreadChange(left);
        })
        .catch(() => {});
    }
    if (Number.isFinite(orderId) && orderId > 0) onOpenOrder(orderId);
  }

  return (
    <SubScreen
      title="Notifications"
      onBack={onBack}
      right={
        unread > 0 ? (
          <Pressable onPress={markAll} hitSlop={8}>
            <Text style={styles.markAll}>Mark all read</Text>
          </Pressable>
        ) : undefined
      }
    >
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
        {!items && !error && <ActivityIndicator style={styles.loader} color={colors.primary} />}
        {!!error && <Text style={styles.error}>{error}</Text>}
        {items && items.length === 0 && <Text style={styles.empty}>No notifications yet. New orders and rider updates will show up here for 30 days.</Text>}

        {items?.map((n) => {
          const when = `${formatDay(n.createdAt)}, ${formatClock(n.createdAt) ?? ''}`;
          return (
            <Pressable key={n.id} onPress={() => open(n)} style={[styles.row, !n.readAt && styles.rowUnread]}>
              <View style={styles.icon}>
                <AppIcon name={n.type.includes('order') ? 'orders' : 'bell'} size={17} color={colors.primaryMid} />
              </View>
              <View style={styles.flex}>
                <View style={styles.titleRow}>
                  <Text style={styles.title} numberOfLines={2}>
                    {n.title}
                  </Text>
                  {!n.readAt && <View style={styles.dot} />}
                </View>
                {!!n.body && <Text style={styles.body}>{n.body}</Text>}
                <Text style={styles.when}>{when}</Text>
              </View>
            </Pressable>
          );
        })}

        {!!next && (
          <Pressable onPress={loadMore} style={styles.moreBtn}>
            {more ? <ActivityIndicator color={colors.primary} /> : <Text style={styles.moreText}>Show older</Text>}
          </Pressable>
        )}
      </ScrollView>
    </SubScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 110 },
  markAll: { fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.primaryMid },
  loader: { marginTop: 30 },
  error: { fontFamily: fonts.bodyBold, fontSize: 13, color: status.alert },
  empty: { marginTop: 24, textAlign: 'center', fontFamily: fonts.body, fontSize: 13.5, lineHeight: 20, color: colors.bodyMuted },
  row: { flexDirection: 'row', gap: 12, padding: 12, marginBottom: 10, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  rowUnread: { borderColor: colors.primaryMid, backgroundColor: colors.primaryTint },
  icon: { width: 36, height: 36, borderRadius: 11, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { flex: 1, fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.ink },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 5, backgroundColor: status.alert },
  body: { marginTop: 2, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.body },
  when: { marginTop: 4, fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight },
  moreBtn: { alignItems: 'center', paddingVertical: 14 },
  moreText: { fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.primaryMid },
});
