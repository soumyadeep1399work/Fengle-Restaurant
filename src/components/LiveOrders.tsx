import React, { useMemo, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, status } from '../theme';
import AppIcon from './AppIcon';
import { isAwaitingPickup } from './PickupBanner';
import { useOrders } from '../context/OrdersContext';
import { Order } from '../types';
import { formatMoney } from '../utils/money';
import { itemsSummary, placedAgo, statusStyle, useTick } from '../utils/orderFormat';
import { formatClock } from '../utils/time';

const CARD_HEIGHT = 156;

/**
 * Live orders on Home, one slide per order: new orders waiting for an answer first (oldest first, the most urgent),
 * then the ones being prepared or on their way. Swipe sideways to move between them.
 */
export default function LiveOrders({ onOpenOrder, onSeeAll }: { onOpenOrder: (id: number) => void; onSeeAll: () => void }) {
  const { newOrders, activeOrders, acknowledge, ackedIds } = useOrders();
  useTick(30000); // keeps "2 min ago" fresh
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);

  const slides = useMemo<Order[]>(() => {
    const waiting = [...newOrders].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    // In progress: a rider who has arrived or food that is ready comes first, then the newest.
    const rank = (o: Order) => (o.riderArrivedAt && o.status === 'accepted' ? 0 : isAwaitingPickup(o) ? 1 : 2);
    const moving = [...activeOrders].sort((a, b) => rank(a) - rank(b) || Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return [...waiting, ...moving];
  }, [newOrders, activeOrders]);

  if (slides.length === 0) return null;

  const current = Math.min(page, slides.length - 1);

  function onScrollEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
    if (width > 0) setPage(Math.round(e.nativeEvent.contentOffset.x / width));
  }

  return (
    <View>
      <View style={styles.head}>
        <Text style={styles.title}>Live Orders</Text>
        <View style={styles.count}>
          <Text style={styles.countText}>{slides.length}</Text>
        </View>
        <View style={styles.flex} />
        <Pressable onPress={onSeeAll} hitSlop={8}>
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      </View>

      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScrollEnd} nestedScrollEnabled>
            {slides.map((o) => (
              <View key={o.id} style={{ width }}>
                {o.status === 'placed' ? (
                  <NewSlide order={o} acked={ackedIds.has(o.id)} onView={() => onOpenOrder(o.id)} onAck={() => acknowledge(o.id)} />
                ) : (
                  <ProgressSlide order={o} onView={() => onOpenOrder(o.id)} />
                )}
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      {slides.length > 1 && (
        <View style={styles.dots}>
          {slides.map((o, i) => (
            <View key={o.id} style={[styles.dot, i === current && styles.dotOn]} />
          ))}
        </View>
      )}
    </View>
  );
}

function NewSlide({ order, acked, onView, onAck }: { order: Order; acked: boolean; onView: () => void; onAck: () => void }) {
  return (
    <LinearGradient colors={[colors.primary, '#2F0F6B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
      <View style={styles.row}>
        <View style={styles.bell}>
          <AppIcon name="bell" size={20} color={colors.gold} />
        </View>
        <View style={styles.flex}>
          <View style={styles.titleRow}>
            <Text style={styles.newTitle}>Upcoming Order!</Text>
            <View style={styles.newChip}>
              <Text style={styles.newChipText}>New</Text>
            </View>
          </View>
          <Text style={styles.newLine}>
            Order #{order.id} · {formatMoney(order.itemTotal)}
          </Text>
          <Text style={styles.newSub} numberOfLines={1}>
            {placedAgo(order.createdAt)} · {itemsSummary(order.items)}
          </Text>
        </View>
      </View>
      <View style={styles.buttons}>
        <Pressable onPress={onView} style={[styles.btn, styles.btnWhite]}>
          <Text style={styles.btnWhiteText}>View Order</Text>
        </Pressable>
        <Pressable onPress={onAck} disabled={acked} style={[styles.btn, styles.btnOutline, acked && styles.btnDone]}>
          {acked && <AppIcon name="check" size={14} color="#FFFFFF" strokeWidth={3} />}
          <Text style={styles.btnOutlineText}>{acked ? 'Acknowledged' : 'Acknowledge'}</Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

function ProgressSlide({ order, onView }: { order: Order; onView: () => void }) {
  const chip = statusStyle(order);
  const arrived = order.riderArrivedAt ? formatClock(order.riderArrivedAt) : null;
  const ready = isAwaitingPickup(order);
  return (
    <View style={[styles.card, styles.progressCard]}>
      <View style={styles.row}>
        <View style={[styles.bell, styles.bagIcon]}>
          <AppIcon name="bag" size={20} color={colors.primaryMid} />
        </View>
        <View style={styles.flex}>
          <View style={styles.titleRow}>
            <Text style={styles.progTitle}>
              Order #{order.id} · {formatMoney(order.itemTotal)}
            </Text>
          </View>
          <Text style={styles.progSub} numberOfLines={1}>
            {placedAgo(order.createdAt)} · {itemsSummary(order.items)}
          </Text>
        </View>
        <View style={[styles.statusChip, { backgroundColor: chip.bg }]}>
          <Text style={[styles.statusChipText, { color: chip.color }]}>{chip.label}</Text>
        </View>
      </View>
      {(ready || arrived) && (
        <Text style={styles.progNote}>
          {arrived ? `${order.status === 'accepted' ? 'Rider has arrived' : 'Rider arrived'} · ${arrived}` : `Pickup number #${order.id}`}
        </Text>
      )}
      <Pressable onPress={onView} style={[styles.btn, styles.btnPrimary]}>
        <Text style={styles.btnPrimaryText}>View Order</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { marginTop: 18, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: fonts.heading, fontSize: 16, color: colors.ink },
  count: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: status.alert, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: fonts.bodyExtraBold, fontSize: 11.5, color: '#FFFFFF' },
  seeAll: { fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.primaryMid },
  card: { height: CARD_HEIGHT, borderRadius: 18, padding: 14, justifyContent: 'space-between' },
  progressCard: { borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bell: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  bagIcon: { backgroundColor: colors.primaryTint },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  newTitle: { fontFamily: fonts.bodyExtraBold, fontSize: 15, color: '#FFFFFF' },
  newChip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99, backgroundColor: status.alert },
  newChipText: { fontFamily: fonts.bodyExtraBold, fontSize: 10.5, color: '#FFFFFF' },
  newLine: { marginTop: 3, fontFamily: fonts.bodyBold, fontSize: 14, color: '#FFFFFF' },
  newSub: { marginTop: 2, fontFamily: fonts.body, fontSize: 12, color: 'rgba(255,255,255,0.75)' },
  buttons: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, height: 42, borderRadius: 21, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  btnWhite: { backgroundColor: '#FFFFFF' },
  btnWhiteText: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: colors.primary },
  btnOutline: { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.85)' },
  btnDone: { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.4)' },
  btnOutlineText: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: '#FFFFFF' },
  btnPrimary: { flex: 0, alignSelf: 'stretch', backgroundColor: colors.primary },
  btnPrimaryText: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: colors.surfaceCream },
  progTitle: { fontFamily: fonts.bodyExtraBold, fontSize: 15, color: colors.ink },
  progSub: { marginTop: 3, fontFamily: fonts.body, fontSize: 12, color: colors.mutedLight },
  progNote: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.primaryMid },
  statusChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  statusChipText: { fontFamily: fonts.bodyExtraBold, fontSize: 11 },
  dots: { marginTop: 10, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.borderAlt },
  dotOn: { width: 20, backgroundColor: colors.primaryMid },
});
