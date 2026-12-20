import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import { useOrders } from '../context/OrdersContext';
import AlertHealthBanner from '../components/AlertHealthBanner';
import AppIcon from '../components/AppIcon';
import DocumentsBanner from '../components/DocumentsBanner';
import OfflineStrip from '../components/OfflineStrip';
import OrderCard from '../components/OrderCard';
import { Order } from '../types';
import { confirmReject, showError } from '../utils/actions';
import { useTick } from '../utils/orderFormat';

type Segment = 'live' | 'ready' | 'history';

const EMPTY_TEXT: Record<Segment, string> = {
  live: 'No live orders. We’ll alert you the moment one arrives.',
  ready: 'No orders waiting to be collected.',
  history: 'Nothing here yet.',
};

/** Matches "#1085", "1085" or any dish name in the order. */
function matches(o: Order, q: string): boolean {
  const needle = q.trim().toLowerCase().replace(/^#/, '');
  if (!needle) return true;
  return String(o.id).includes(needle) || o.items.some((i) => i.name.toLowerCase().includes(needle));
}

export default function OrdersScreen({ onOpenOrder }: { onOpenOrder: (id: number) => void }) {
  const { orders, loading, loadError, newOrders, historyOrders, refresh, accept, reject, markPreparing, markOrderReady } = useOrders();
  const [segment, setSegment] = useState<Segment>('live');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  useTick();

  // Live: new orders waiting for an answer (oldest first, the most urgent), then the ones being prepared (accepted, not yet marked ready).
  // Ready: marked ready, or already with the rider but not delivered.
  const live = useMemo(() => {
    const waiting = [...newOrders].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    return [...waiting, ...orders.filter((o) => o.status === 'accepted' && !o.readyAt)];
  }, [orders, newOrders]);
  const ready = useMemo(() => orders.filter((o) => (o.status === 'accepted' && !!o.readyAt) || o.status === 'picked_up' || o.status === 'on_the_way'), [orders]);

  const tabs: { key: Segment; label: string; count: number | null; list: Order[] }[] = [
    { key: 'live', label: 'Live Orders', count: live.length, list: live },
    { key: 'ready', label: 'Ready', count: ready.length, list: ready },
    { key: 'history', label: 'History', count: null, list: historyOrders },
  ];
  const current = tabs.find((t) => t.key === segment)!;
  const list = current.list.filter((o) => matches(o, query));

  async function run(id: number, action: () => Promise<void>) {
    setBusyId(id);
    try {
      await action();
    } catch (e) {
      showError(e);
    } finally {
      setBusyId(null);
    }
  }

  async function onRefresh() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  function toggleSearch() {
    setSearching((v) => !v);
    setQuery('');
  }

  return (
    <View style={styles.flex}>
      <View style={styles.header}>
        <Text style={styles.title}>Orders</Text>
        <Pressable onPress={toggleSearch} hitSlop={10} style={styles.iconBtn} accessibilityLabel="Search orders">
          <AppIcon name={searching ? 'close' : 'search'} size={19} color={colors.ink} />
        </Pressable>
      </View>
      {searching && (
        <View style={styles.searchBox}>
          <AppIcon name="search" size={16} color={colors.mutedLight} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search order number or dish"
            placeholderTextColor={colors.faint}
            style={styles.searchInput}
            autoFocus
            returnKeyType="search"
          />
        </View>
      )}
      <AlertHealthBanner />
      <OfflineStrip />
      <DocumentsBanner />
      <View style={styles.segments}>
        {tabs.map((t) => {
          const on = t.key === segment;
          return (
            <Pressable key={t.key} onPress={() => setSegment(t.key)} style={[styles.segment, on && styles.segmentOn]}>
              <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{t.count == null ? t.label : `${t.label} (${t.count})`}</Text>
              {t.key === 'live' && newOrders.length > 0 && !on && <View style={styles.dot} />}
            </Pressable>
          );
        })}
      </View>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      >
        {!!loadError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{loadError}</Text>
          </View>
        )}
        {list.map((o) => (
          <OrderCard
            key={o.id}
            order={o}
            busy={busyId === o.id}
            onOpen={() => onOpenOrder(o.id)}
            onAccept={() => run(o.id, () => accept(o.id))}
            onReject={() => confirmReject(() => run(o.id, () => reject(o.id)))}
            onStartPreparing={() => run(o.id, () => markPreparing(o.id))}
            onMarkReady={() => run(o.id, () => markOrderReady(o.id))}
          />
        ))}
        {!loading && list.length === 0 && <Text style={styles.empty}>{query.trim() ? 'No orders match your search.' : EMPTY_TEXT[segment]}</Text>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 10 },
  title: { fontFamily: fonts.heading, fontSize: 22, letterSpacing: -0.6, color: colors.ink },
  iconBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(37,28,33,0.06)', alignItems: 'center', justifyContent: 'center' },
  searchBox: { marginHorizontal: 20, marginBottom: 10, paddingHorizontal: 12, height: 42, borderRadius: 12, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.ink, paddingVertical: 0 },
  segments: { flexDirection: 'row', gap: 6, paddingHorizontal: 20, paddingBottom: 12 },
  segment: { flex: 1, height: 34, borderRadius: 99, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.borderAlt },
  segmentOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  segmentText: { fontFamily: fonts.bodyExtraBold, fontSize: 11.5, color: colors.bodyMuted },
  segmentTextOn: { color: colors.surfaceCream },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: status.alert },
  content: { paddingHorizontal: 20, paddingBottom: 110 },
  empty: { marginTop: 40, textAlign: 'center', fontFamily: fonts.body, fontSize: 13, color: colors.mutedLight },
  errorBanner: { marginBottom: 12, padding: 12, borderRadius: 12, backgroundColor: status.newBg, borderWidth: 1, borderColor: '#E3A9A9' },
  errorText: { fontFamily: fonts.bodyExtraBold, fontSize: 12.5, color: status.newText },
});
