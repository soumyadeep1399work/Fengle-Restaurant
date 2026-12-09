import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import { Order } from '../types';
import { formatMoney } from '../utils/money';
import { orderTitle, placedAgo, statusStyle } from '../utils/orderFormat';
import AppIcon from './AppIcon';
import Button from './Button';
import PickupBanner from './PickupBanner';

interface Props {
  order: Order;
  busy: boolean;
  onOpen: () => void;
  onAccept: () => void;
  onReject: () => void;
  onStartPreparing: () => void;
  onMarkReady: () => void;
}

export default function OrderCard({ order, busy, onOpen, onAccept, onReject, onStartPreparing, onMarkReady }: Props) {
  const [expanded, setExpanded] = useState(false);
  const isNew = order.status === 'placed';
  const accepted = order.status === 'accepted';
  const canStartPreparing = accepted && !order.preparationStartedAt;
  const canMarkReady = accepted && !!order.preparationStartedAt && !order.readyAt;
  const chip = statusStyle(order);
  // A new order is decided with buttons and a fresh acceptance with "Start preparing";
  // everything else shows where the food is instead.
  const showChip = !isNew && !canStartPreparing;
  const count = order.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <View style={styles.card}>
      <Pressable onPress={onOpen} style={styles.body}>
        <View style={styles.row}>
          <View style={styles.bag}>
            <AppIcon name="bag" size={18} color={colors.primaryMid} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.title}>{orderTitle(order)}</Text>
            <Text style={styles.ago}>{placedAgo(order.createdAt)}</Text>
          </View>
          <View style={styles.right}>
            <Text style={styles.total}>{formatMoney(order.itemTotal)}</Text>
            {showChip && (
              <View style={[styles.chip, { backgroundColor: chip.bg }]}>
                <Text style={[styles.chipText, { color: chip.color }]}>{chip.label}</Text>
              </View>
            )}
          </View>
        </View>
        {order.isClubbed && <Text style={styles.club}>Clubbed: {order.categoriesLabel} — one delivery</Text>}
        <Pressable onPress={() => setExpanded((v) => !v)} hitSlop={6} style={styles.itemsRow}>
          <Text style={styles.itemsText}>{count === 1 ? '1 item' : `${count} items`}</Text>
          <View style={expanded ? styles.flip : undefined}>
            <AppIcon name="chevronDown" size={16} color={colors.bodyMuted} />
          </View>
        </Pressable>
        {expanded && (
          <View style={styles.itemList}>
            {order.items.map((i) => (
              <Text key={i.itemId} style={styles.itemLine}>
                {i.name} × {i.quantity}
              </Text>
            ))}
          </View>
        )}
        <PickupBanner order={order} compact />
      </Pressable>
      {isNew && (
        <View style={styles.actions}>
          <Button label="Accept" height={40} radius={10} fontSize={13} loading={busy} onPress={onAccept} style={styles.flex2} />
          <Button label="Reject" variant="outline" height={40} radius={10} fontSize={13} disabled={busy} onPress={onReject} style={styles.flex} />
        </View>
      )}
      {canStartPreparing && (
        <View style={styles.actionSingle}>
          <Button label="Start preparing" variant="gold" height={40} radius={10} fontSize={13} loading={busy} onPress={onStartPreparing} />
        </View>
      )}
      {canMarkReady && (
        <View style={styles.actionSingle}>
          <Button label="Mark ready" variant="gold" height={40} radius={10} fontSize={13} loading={busy} onPress={onMarkReady} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, borderColor: colors.borderAlt, marginBottom: 12, overflow: 'hidden', backgroundColor: colors.surface },
  body: { padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bag: { width: 38, height: 38, borderRadius: 11, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.heading, fontSize: 16, letterSpacing: -0.3, color: colors.ink },
  ago: { marginTop: 1, fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight },
  right: { alignItems: 'flex-end', gap: 4 },
  total: { fontFamily: fonts.heading, fontSize: 17, letterSpacing: -0.4, color: colors.ink },
  club: { marginTop: 8, fontFamily: fonts.bodyExtraBold, fontSize: 10.5, color: colors.primaryMid },
  itemsRow: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.borderLight, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  itemsText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.body },
  flip: { transform: [{ rotate: '180deg' }] },
  itemList: { marginTop: 6, gap: 3 },
  itemLine: { fontFamily: fonts.body, fontSize: 12.5, color: colors.bodyMuted },
  chip: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 99 },
  chipText: { fontFamily: fonts.bodyExtraBold, fontSize: 10.5 },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingBottom: 14 },
  actionSingle: { paddingHorizontal: 14, paddingBottom: 14 },
  flex: { flex: 1 },
  flex2: { flex: 1.4 },
});
