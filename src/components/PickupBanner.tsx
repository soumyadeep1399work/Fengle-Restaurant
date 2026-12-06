import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import { Order } from '../types';
import { formatClock } from '../utils/time';

/** True once the kitchen has marked the food ready and it hasn't been collected yet. */
export const isAwaitingPickup = (o: Pick<Order, 'status' | 'readyAt'>) => o.status === 'accepted' && !!o.readyAt;

/**
 * Shown on a Ready order so staff can read the number out (or write it on the bag) when the rider arrives to collect it, and
 * so the rider and the kitchen can check they are handing over the same order. Also says when the rider reached the kitchen.
 */
export default function PickupBanner({ order, compact = false }: { order: Pick<Order, 'id' | 'status' | 'readyAt' | 'riderArrivedAt'>; compact?: boolean }) {
  const arrived = order.riderArrivedAt ? formatClock(order.riderArrivedAt) : null;
  const ready = isAwaitingPickup(order);
  if (!ready && !arrived) return null;
  return (
    <View style={[styles.box, compact && styles.boxCompact, ready ? styles.boxReady : styles.boxArrived]}>
      {ready && (
        <>
          <Text style={styles.hint}>Order number for pickup</Text>
          <Text style={[styles.number, compact && styles.numberCompact]} accessibilityLabel={`Order number ${order.id}`}>
            #{order.id}
          </Text>
        </>
      )}
      {!!arrived && (
        <Text style={[styles.arrived, ready && styles.arrivedAfter]}>
          {order.status === 'accepted' ? 'Rider has arrived · ' : 'Rider arrived · '}
          {arrived}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 12, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 12 },
  boxCompact: { marginTop: 10, paddingVertical: 8 },
  boxReady: { backgroundColor: colors.primaryTint },
  boxArrived: { backgroundColor: colors.goldChipBg },
  hint: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.primaryMid },
  number: { marginTop: 2, fontFamily: fonts.heading, fontSize: 56, lineHeight: 64, letterSpacing: -1.5, color: colors.ink },
  numberCompact: { fontSize: 38, lineHeight: 44 },
  arrived: { fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.goldChipText },
  arrivedAfter: { marginTop: 6 },
});
