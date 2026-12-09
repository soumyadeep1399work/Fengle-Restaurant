import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import AppIcon, { IconName } from '../components/AppIcon';
import AlertHealthBanner from '../components/AlertHealthBanner';
import DocumentsBanner from '../components/DocumentsBanner';
import { fetchSales } from '../api/sales';
import { fetchDashboard } from '../api/dashboard';
import { fetchNotifications } from '../api/notifications';
import { useAuth, usePermissions } from '../context/AuthContext';
import { useOrders } from '../context/OrdersContext';
import { Dashboard, SalesReport } from '../types';
import NotificationsScreen from './NotificationsScreen';
import { formatMoney } from '../utils/money';
import { changeText, todayYmd } from '../utils/salesDates';
import { hoursText, useOnlineStatus } from '../utils/useOnlineStatus';
import { usePullRefresh } from '../utils/usePullRefresh';
import type { AccountScreenKey } from './AccountScreen';

function Tile({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={styles.tile}>
      <View style={styles.tileIcon}>
        <AppIcon name={icon} size={18} color={colors.primaryMid} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.tileValue} numberOfLines={1}>
          {value}
        </Text>
        <Text style={styles.tileLabel}>{label}</Text>
      </View>
    </View>
  );
}

function QuickAction({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.action}>
      <View style={styles.actionIcon}>
        <AppIcon name={icon} size={20} color={colors.primaryMid} />
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

/** The landing screen: is the kitchen taking orders, how today is going, and shortcuts to the things used most. */
export default function HomeScreen({
  onOpenAccount,
  onGoOrders,
  onOpenOrder,
}: {
  onOpenAccount: (screen: AccountScreenKey) => void;
  onGoOrders: () => void;
  onOpenOrder: (orderId: number) => void;
}) {
  const { user } = useAuth();
  const { can, isOwner } = usePermissions();
  const { orders, newOrders, refresh } = useOrders();
  const { profile, busy, reload, toggle } = useOnlineStatus();
  const [day, setDay] = useState<SalesReport | null>(null);
  const [week, setWeek] = useState<SalesReport | null>(null);
  const [dash, setDash] = useState<Dashboard | null>(null);
  const [unread, setUnread] = useState(0);
  const [bellOpen, setBellOpen] = useState(false);

  const loadUnread = useCallback(async () => {
    try {
      setUnread((await fetchNotifications(1)).unread);
    } catch {
      /* the bell just shows no badge */
    }
  }, []);

  const loadSales = useCallback(async () => {
    // The one-call dashboard (staging/new backend); older backends fall back to the sales report below.
    fetchDashboard().then(setDash).catch(() => setDash(null));
    loadUnread();
    if (!can('reports')) return;
    try {
      const t = todayYmd();
      const [d, w] = await Promise.all([fetchSales('day', t), fetchSales('week', t)]);
      setDay(d);
      setWeek(w);
    } catch {
      /* the tiles just stay at their dashes */
    }
  }, [can, loadUnread]);

  useEffect(() => {
    loadSales();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') loadSales();
    });
    return () => sub.remove();
  }, [loadSales]);

  const pullRefresh = usePullRefresh(() => Promise.all([loadSales(), refresh(), reload()]));
  const closeBell = useCallback(() => setBellOpen(false), []);

  const name = profile?.name ?? user?.name ?? 'Your kitchen';
  const preparing = orders.filter((o) => o.status === 'accepted' && !o.readyAt).length;
  const s = day?.summary;
  const dashes = '—';
  // Counts come from the one-call dashboard when the backend has it, else from the sales report. Money only when this role may see it.
  const received = dash ? dash.today.ordersReceived : s ? s.ordersReceived : null;
  const completed = dash ? dash.today.ordersCompleted : s ? s.ordersCompleted : null;
  const cancelled = dash ? dash.today.ordersCancelled : null;
  const sales = dash ? dash.today.grossSales : s && can('reports') ? s.grossSales : null;
  const online = profile?.online ?? null;
  const hours = hoursText(profile);
  const outsideHours = online === true && !!hours && profile?.isOpenNow === false;

  const change = day ? changeText(day.summary.grossSales, day.previous.grossSales) : null;
  const bars = (week?.days ?? []).slice(-7);
  const maxBar = Math.max(1, ...bars.map((b) => b.grossSales));

  if (bellOpen) {
    return (
      <NotificationsScreen
        onBack={closeBell}
        onOpenOrder={(id) => {
          setBellOpen(false);
          onOpenOrder(id);
        }}
        onUnreadChange={setUnread}
      />
    );
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
      <View style={styles.brandRow}>
        <View>
          <Text style={styles.brand}>Fengle</Text>
          <Text style={styles.brandSub}>BUSINESS</Text>
        </View>
        <Pressable onPress={() => setBellOpen(true)} style={styles.bell} accessibilityLabel="Notifications" hitSlop={8}>
          <AppIcon name="bell" size={20} color={colors.ink} />
          {unread > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
            </View>
          )}
        </Pressable>
      </View>

      <AlertHealthBanner />
      <DocumentsBanner />

      <View style={styles.kitchen}>
        <View style={styles.kitchenTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.kitchenName} numberOfLines={1}>
              {name}
            </Text>
            <Text style={styles.kitchenSub}>Restaurant Partner</Text>
          </View>
        </View>
        {online !== null && (
          <View style={[styles.statusRow, online ? styles.statusOn : styles.statusOff]}>
            <View style={[styles.dot, { backgroundColor: online ? colors.veg : status.alert }]} />
            <View style={styles.flex}>
              <Text style={[styles.statusTitle, { color: online ? status.doneText : status.newText }]}>{online ? 'ONLINE' : 'OFFLINE'}</Text>
              <Text style={styles.statusSub}>
                {profile?.temporarilyClosed ? 'Temporarily closed' : !online ? 'Not accepting orders' : outsideHours ? 'Outside service hours' : 'Accepting Orders'}
              </Text>
            </View>
            {can('availability') && (
            <Switch
              value={online}
              onValueChange={toggle}
              disabled={busy}
              trackColor={{ false: status.trackOff, true: colors.veg }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Online or offline"
            />
            )}
          </View>
        )}
        <Pressable onPress={() => can('availability') && onOpenAccount('availability')} style={styles.hoursRow}>
          <AppIcon name="clock" size={17} color={colors.primaryMid} />
          <Text style={styles.hoursText}>{hours ? `Today’s Hours : ${hours}` : 'Open all day'}</Text>
          <AppIcon name="chevronRight" size={16} color={colors.faint} />
        </Pressable>
      </View>

      {newOrders.length > 0 && (
        <Pressable onPress={onGoOrders} style={styles.newCard}>
          <View style={styles.newDot} />
          <Text style={styles.newText}>
            {newOrders.length === 1 ? '1 new order is waiting' : `${newOrders.length} new orders are waiting`}
          </Text>
          <Text style={styles.newLink}>View</Text>
        </Pressable>
      )}

      <Text style={styles.section}>Today’s Overview</Text>
      <View style={styles.grid}>
        {sales != null ? (
          <Tile icon="wallet" label="Total Sales" value={formatMoney(sales)} />
        ) : (
          <Tile icon="close" label="Cancelled" value={received != null ? String(cancelled ?? 0) : dashes} />
        )}
        <Tile icon="orders" label="Total Orders" value={received != null ? String(received) : dashes} />
        <Tile icon="menu" label="Preparing" value={String(preparing)} />
        <Tile icon="check" label="Completed" value={completed != null ? String(completed) : dashes} />
      </View>

      {can('reports') && (
      <View style={styles.trend}>
        <View style={styles.flex}>
          <Text style={styles.trendTitle}>Sales Trend</Text>
          <Text style={styles.trendSub}>(vs previous day)</Text>
          <Text style={[styles.trendChange, change?.up === true && { color: colors.veg }, change?.up === false && { color: status.alert }]}>
            {change ? `${change.up === true ? '▲ ' : change.up === false ? '▼ ' : ''}${change.text}` : dashes}
          </Text>
        </View>
        <View style={styles.bars}>
          {bars.length === 0 && <View style={[styles.bar, { height: 6 }]} />}
          {bars.map((b, i) => (
            <View key={b.date} style={[styles.bar, i === bars.length - 1 && styles.barLast, { height: Math.max(6, Math.round((b.grossSales / maxBar) * 56)) }]} />
          ))}
        </View>
      </View>
      )}

      <Text style={styles.section}>Quick Actions</Text>
      <View style={styles.actions}>
        {can('menu') && <QuickAction icon="menu" label={'Manage\nMenu'} onPress={() => onOpenAccount('menu')} />}
        {can('availability') && <QuickAction icon="calendar" label={'Set\nAvailability'} onPress={() => onOpenAccount('availability')} />}
        {isOwner && <QuickAction icon="staff" label={'Manage\nStaff'} onPress={() => onOpenAccount('staff')} />}
        {can('support') && <QuickAction icon="support" label={'Support\n& Help'} onPress={() => onOpenAccount('support')} />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 110 },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 14, paddingBottom: 12 },
  brand: { fontFamily: fonts.headingBlack, fontSize: 28, letterSpacing: -1, color: colors.primary },
  brandSub: { marginTop: -4, fontFamily: fonts.bodyExtraBold, fontSize: 10, letterSpacing: 2.2, color: colors.gold },
  kitchen: { padding: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface, gap: 12 },
  kitchenTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.bodyExtraBold, fontSize: 18, color: colors.primaryMid },
  kitchenName: { fontFamily: fonts.bodyExtraBold, fontSize: 16, color: colors.ink },
  kitchenSub: { marginTop: 1, fontFamily: fonts.body, fontSize: 12, color: colors.mutedLight },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingLeft: 12, paddingRight: 8, borderRadius: 12, borderWidth: 1 },
  statusOn: { backgroundColor: status.doneBg, borderColor: '#BFDCCA' },
  statusOff: { backgroundColor: status.newBg, borderColor: '#E3A9A9' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  statusTitle: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, letterSpacing: 0.4 },
  statusSub: { marginTop: 1, fontFamily: fonts.body, fontSize: 12, color: colors.body },
  hoursRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  hoursText: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.body },
  bell: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderAlt, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -3, right: -3, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: status.alert, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fonts.bodyExtraBold, fontSize: 10, color: '#FFFFFF' },
  newCard: { marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: status.newBg, borderWidth: 1, borderColor: '#E3A9A9', flexDirection: 'row', alignItems: 'center', gap: 10 },
  newDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: status.alert },
  newText: { flex: 1, fontFamily: fonts.bodyExtraBold, fontSize: 13, color: status.newText },
  newLink: { fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.primaryMid },
  section: { marginTop: 22, marginBottom: 10, fontFamily: fonts.heading, fontSize: 16, color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48.5%', flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  tileIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  tileValue: { fontFamily: fonts.heading, fontSize: 17, letterSpacing: -0.4, color: colors.ink },
  tileLabel: { marginTop: 1, fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight },
  trend: { marginTop: 14, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  trendTitle: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: colors.ink },
  trendSub: { marginTop: 1, fontFamily: fonts.body, fontSize: 11, color: colors.mutedLight },
  trendChange: { marginTop: 8, fontFamily: fonts.heading, fontSize: 20, letterSpacing: -0.5, color: colors.bodyMuted },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 60 },
  bar: { width: 14, borderRadius: 4, backgroundColor: colors.primaryTint },
  barLast: { backgroundColor: colors.primaryMid },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  actionIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { textAlign: 'center', fontFamily: fonts.bodyBold, fontSize: 11.5, lineHeight: 15, color: colors.body },
});
