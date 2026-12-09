import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, status } from '../theme';
import AppIcon, { IconName } from '../components/AppIcon';
import Button from '../components/Button';
import DatePickerSheet from '../components/DatePickerSheet';
import DownloadButtons from '../components/DownloadButtons';
import { fetchSales } from '../api/sales';
import { SalesPeriod, SalesReport } from '../types';
import { formatMoney } from '../utils/money';
import { usePullRefresh } from '../utils/usePullRefresh';
import { addDays, changeText, periodLabel, previousLabel, shortDayLabel, todayYmd } from '../utils/salesDates';

type View_ = 'overview' | 'days' | 'download';

const PERIODS: { key: SalesPeriod; label: string }[] = [
  { key: 'day', label: 'Daily' },
  { key: 'week', label: 'Weekly' },
  { key: 'month', label: 'Monthly' },
];

const VIEWS: { key: View_; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'days', label: 'Day-wise' },
  { key: 'download', label: 'Download' },
];

const signed = (n: number) => `${n < 0 ? '−' : n > 0 ? '+' : ''}${formatMoney(Math.abs(n))}`;
const orders = (n: number) => `${n} ${n === 1 ? 'order' : 'orders'}`;

function Change({ current, previous, goodUp = true }: { current: number; previous: number; goodUp?: boolean }) {
  const c = changeText(current, previous);
  const color = c.up === null ? colors.mutedLight : c.up === goodUp ? colors.veg : status.alert;
  return <Text style={[styles.change, { color }]}>{c.text}</Text>;
}

function Line({ label, value, note, strong }: { label: string; value: string; note?: string; strong?: boolean }) {
  return (
    <View style={styles.line}>
      <View style={styles.flex}>
        <Text style={[styles.lineLabel, strong && styles.lineStrong]}>{label}</Text>
        {!!note && <Text style={styles.lineNote}>{note}</Text>}
      </View>
      <Text style={[styles.lineValue, strong && styles.lineStrong]}>{value}</Text>
    </View>
  );
}

function Tile({ icon, label, value, sub }: { icon: IconName; label: string; value: string; sub?: React.ReactNode }) {
  return (
    <View style={styles.tile}>
      <View style={styles.tileIcon}>
        <AppIcon name={icon} size={17} color={colors.primaryMid} />
      </View>
      <Text style={styles.tileValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.tileLabel}>{label}</Text>
      {sub}
    </View>
  );
}

/**
 * Reports: Daily / Weekly / Monthly figures for a chosen date, split into Overview, Day-wise and Download.
 * Money shown is what Fengle pays (earnings, net payable) — never a margin or commission.
 */
export default function SalesReportView() {
  const [period, setPeriod] = useState<SalesPeriod>('day');
  const [date, setDate] = useState(todayYmd());
  const [view, setView] = useState<View_>('overview');
  const [report, setReport] = useState<SalesReport | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [picking, setPicking] = useState(false);

  const load = useCallback(async () => {
    try {
      setReport(await fetchSales(period, date));
      setState('ready');
    } catch {
      setState((s) => (s === 'ready' ? s : 'error'));
    }
  }, [period, date]);

  useEffect(() => {
    setState('loading');
    load();
  }, [load]);

  const pullRefresh = usePullRefresh(load);

  // The report we show belongs to the period/date we asked for; between a tap and the answer it would be stale.
  const shown = report && report.period === period ? report : null;
  const canGoNext = !!shown && shown.to < todayYmd();
  const s = shown?.summary;
  const p = shown?.previous;
  const maxBar = shown ? Math.max(1, ...shown.days.map((d) => d.grossSales)) : 1;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
      <View style={styles.periods}>
        {PERIODS.map((x) => (
          <Pressable key={x.key} onPress={() => x.key !== period && setPeriod(x.key)} style={[styles.period, x.key === period && styles.periodOn]}>
            <Text style={[styles.periodText, x.key === period && styles.periodTextOn]}>{x.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.nav}>
        <Pressable onPress={() => shown && setDate(addDays(shown.from, -1))} disabled={!shown} hitSlop={8} style={styles.navArrow} accessibilityLabel="Previous">
          <AppIcon name="back" size={16} color={colors.ink} strokeWidth={2.4} />
        </Pressable>
        <Pressable onPress={() => setPicking(true)} style={styles.navLabel}>
          <AppIcon name="calendar" size={16} color={colors.primaryMid} />
          <Text style={styles.navLabelText}>{shown ? periodLabel(period, shown.from, shown.to) : '…'}</Text>
          <AppIcon name="chevronDown" size={14} color={colors.faint} />
        </Pressable>
        <Pressable onPress={() => canGoNext && shown && setDate(addDays(shown.to, 1))} disabled={!canGoNext} hitSlop={8} style={[styles.navArrow, !canGoNext && styles.off]} accessibilityLabel="Next">
          <View style={styles.flip}>
            <AppIcon name="back" size={16} color={colors.ink} strokeWidth={2.4} />
          </View>
        </Pressable>
      </View>

      <View style={styles.tabs}>
        {VIEWS.map((x) => (
          <Pressable key={x.key} onPress={() => setView(x.key)} style={styles.tab}>
            <Text style={[styles.tabText, x.key === view && styles.tabTextOn]}>{x.label}</Text>
            <View style={[styles.underline, x.key === view && styles.underlineOn]} />
          </Pressable>
        ))}
      </View>

      {state === 'loading' && !shown && <ActivityIndicator style={styles.state} color={colors.primary} />}
      {state === 'error' && !shown && (
        <View style={styles.state}>
          <Text style={styles.stateText}>Couldn’t load your sales. Check your connection and try again.</Text>
          <Button label="Try again" height={42} onPress={load} style={styles.retry} />
        </View>
      )}

      {shown && s && p && view === 'overview' && (
        <>
          <View style={styles.grid}>
            <Tile icon="wallet" label="Total Sales" value={formatMoney(s.grossSales)} sub={<Change current={s.grossSales} previous={p.grossSales} />} />
            <Tile icon="orders" label="Total Orders" value={String(s.ordersReceived)} sub={<Change current={s.ordersReceived} previous={p.ordersReceived} />} />
            <Tile icon="check" label="Completed" value={String(s.ordersCompleted)} sub={<Change current={s.ordersCompleted} previous={p.ordersCompleted} />} />
            <Tile icon="close" label="Cancelled" value={String(s.ordersCancelled)} sub={<Change current={s.ordersCancelled} previous={p.ordersCancelled} goodUp={false} />} />
          </View>

          {period !== 'day' && shown.days.length > 1 && (
            <View style={styles.trend}>
              <Text style={styles.trendTitle}>Sales Trend</Text>
              <View style={styles.bars}>
                {shown.days.map((d) => (
                  <View key={d.date} style={styles.barCol}>
                    <View style={[styles.bar, { height: Math.max(4, Math.round((d.grossSales / maxBar) * 64)) }]} />
                  </View>
                ))}
              </View>
              <View style={styles.barLabels}>
                <Text style={styles.barLabel}>{shortDayLabel(shown.days[0].date)}</Text>
                <Text style={styles.barLabel}>{shortDayLabel(shown.days[shown.days.length - 1].date)}</Text>
              </View>
            </View>
          )}

          <LinearGradient colors={[colors.primary, '#2F0F6B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <Text style={styles.heroLabel}>Net payable</Text>
            <Text style={styles.heroValue}>{formatMoney(s.netPayable)}</Text>
            <Text style={styles.heroSub}>{orders(s.ordersCompleted)} completed</Text>
          </LinearGradient>

          <Text style={styles.sectionLabel}>Summary</Text>
          <View style={styles.card}>
            <Line label="Orders received" value={String(s.ordersReceived)} />
            <Line label="Orders completed" value={String(s.ordersCompleted)} />
            <Line label="Orders cancelled" value={String(s.ordersCancelled)} note={s.ordersCancelled > 0 ? `Worth ${formatMoney(s.cancelledValue)} — not paid` : undefined} />
            <Line label="Gross sales" value={formatMoney(s.grossSales)} note="Food value of completed orders" />
            <Line label="Refunds" value={formatMoney(s.refundedValue)} note="Items refunded to customers (marked unavailable)" />
            <Line label="Earnings" value={formatMoney(s.earnings)} note="What Fengle pays for completed orders" />
            <Line label="Adjustments" value={signed(s.adjustments)} note="Deductions or extra payments added by Fengle" />
            <Line label="Net payable" value={formatMoney(s.netPayable)} strong />
          </View>

          <Text style={styles.sectionLabel}>Compared with the {previousLabel(period)}</Text>
          <View style={styles.card}>
            <View style={styles.cmpHead}>
              <Text style={[styles.cmpCol, styles.cmpMetric]} />
              <Text style={styles.cmpCol}>This</Text>
              <Text style={styles.cmpCol}>Before</Text>
              <Text style={styles.cmpCol}>Change</Text>
            </View>
            {[
              { label: 'Orders completed', cur: s.ordersCompleted, prev: p.ordersCompleted, fmt: String, goodUp: true },
              { label: 'Gross sales', cur: s.grossSales, prev: p.grossSales, fmt: formatMoney, goodUp: true },
              { label: 'Net payable', cur: s.netPayable, prev: p.netPayable, fmt: formatMoney, goodUp: true },
              { label: 'Cancelled', cur: s.ordersCancelled, prev: p.ordersCancelled, fmt: String, goodUp: false },
            ].map((m) => (
              <View key={m.label} style={styles.cmpRow}>
                <Text style={[styles.cmpCol, styles.cmpMetric, styles.cmpLabel]}>{m.label}</Text>
                <Text style={[styles.cmpCol, styles.cmpValue]}>{m.fmt(m.cur)}</Text>
                <Text style={[styles.cmpCol, styles.cmpPrev]}>{m.fmt(m.prev)}</Text>
                <View style={styles.cmpCol}>
                  <Change current={m.cur} previous={m.prev} goodUp={m.goodUp} />
                </View>
              </View>
            ))}
          </View>
        </>
      )}

      {shown && s && view === 'days' && (
        <>
          {period === 'day' && (
            <View style={styles.hint}>
              <Text style={styles.hintText}>Day-wise rows list every day of a week or month. You are looking at a single day.</Text>
              <Pressable onPress={() => setPeriod('week')}>
                <Text style={styles.hintLink}>See the whole week</Text>
              </Pressable>
            </View>
          )}
          {shown.days.map((d) => {
            const quiet = d.ordersReceived === 0 && d.ordersCompleted === 0 && d.ordersCancelled === 0;
            return (
              <Pressable
                key={d.date}
                onPress={() => {
                  setPeriod('day');
                  setDate(d.date);
                  setView('overview');
                }}
                style={[styles.dayRow, quiet && styles.dim]}
              >
                <View>
                  <Text style={styles.dayName}>{shortDayLabel(d.date)}</Text>
                  <Text style={styles.dayMeta}>
                    {orders(d.ordersCompleted)}
                    {d.ordersCancelled > 0 ? ` · ${d.ordersCancelled} cancelled` : ''}
                  </Text>
                </View>
                <View style={styles.dayRight}>
                  <Text style={styles.dayAmount}>{formatMoney(d.netPayable)}</Text>
                  <Text style={styles.dayMeta}>Gross {formatMoney(d.grossSales)}</Text>
                </View>
              </Pressable>
            );
          })}
        </>
      )}

      {shown && view === 'download' && (
        <>
          <Text style={styles.hintText}>Download the {period === 'day' ? 'daily' : period === 'week' ? 'weekly' : 'monthly'} report shown above as a PDF or Excel file.</Text>
          <View style={{ height: 12 }} />
          <DownloadButtons request={{ kind: 'sales', period, date }} />
        </>
      )}

      {picking && (
        <DatePickerSheet
          selected={shown?.from ?? date}
          onPick={(ymd) => {
            setPicking(false);
            setDate(ymd);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 110 },
  periods: { flexDirection: 'row', gap: 8 },
  period: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 99, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  periodOn: { backgroundColor: colors.primaryMid, borderColor: colors.primaryMid },
  periodText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.bodyMuted },
  periodTextOn: { color: colors.surface },
  nav: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  navArrow: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  flip: { transform: [{ scaleX: -1 }] },
  off: { opacity: 0.3 },
  navLabel: { flex: 1, height: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 21, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  navLabelText: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.ink },
  tabs: { flexDirection: 'row', marginTop: 14, marginBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  tab: { flex: 1, alignItems: 'center' },
  tabText: { paddingVertical: 9, fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.mutedLight },
  tabTextOn: { fontFamily: fonts.bodyExtraBold, color: colors.ink },
  underline: { height: 3, width: '70%', borderRadius: 2, backgroundColor: 'transparent' },
  underlineOn: { backgroundColor: colors.primaryMid },
  state: { padding: 28, alignItems: 'center' },
  stateText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.bodyMuted, textAlign: 'center' },
  retry: { marginTop: 12, paddingHorizontal: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48.5%', padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  tileIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  tileValue: { fontFamily: fonts.heading, fontSize: 19, letterSpacing: -0.5, color: colors.ink },
  tileLabel: { marginTop: 1, fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight },
  trend: { marginTop: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  trendTitle: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: colors.ink },
  bars: { marginTop: 10, flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 66 },
  barCol: { flex: 1, justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 3, backgroundColor: colors.primaryMid },
  barLabels: { marginTop: 6, flexDirection: 'row', justifyContent: 'space-between' },
  barLabel: { fontFamily: fonts.body, fontSize: 11, color: colors.mutedLight },
  hero: { marginTop: 12, borderRadius: 16, padding: 20 },
  heroLabel: { fontFamily: fonts.bodyBold, fontSize: 11.5, letterSpacing: 1, textTransform: 'uppercase', color: 'rgba(255,248,244,0.75)' },
  heroValue: { marginTop: 6, fontFamily: fonts.heading, fontSize: 30, letterSpacing: -0.8, color: colors.surfaceCream },
  heroSub: { marginTop: 6, fontFamily: fonts.body, fontSize: 11.5, color: 'rgba(255,248,244,0.75)' },
  sectionLabel: { marginTop: 22, marginBottom: 8, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight },
  card: { borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surfaceAlt, paddingHorizontal: 14, paddingVertical: 4 },
  line: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  lineLabel: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.ink },
  lineNote: { marginTop: 2, fontFamily: fonts.body, fontSize: 11, lineHeight: 15, color: colors.mutedLight },
  lineValue: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: colors.ink },
  lineStrong: { fontFamily: fonts.bodyExtraBold, fontSize: 15, color: colors.primaryMid },
  cmpHead: { flexDirection: 'row', paddingTop: 8, paddingBottom: 4 },
  cmpRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.borderLight },
  cmpCol: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 11, color: colors.mutedLight, textAlign: 'right' },
  cmpMetric: { flex: 1.5, textAlign: 'left' },
  cmpLabel: { fontSize: 12.5, color: colors.ink },
  cmpValue: { fontSize: 13, color: colors.ink },
  cmpPrev: { fontSize: 13, color: colors.bodyMuted },
  change: { marginTop: 3, fontFamily: fonts.bodyExtraBold, fontSize: 12, textAlign: 'right' },
  hint: { marginBottom: 6, padding: 12, borderRadius: 12, backgroundColor: colors.primaryTint },
  hintText: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
  hintLink: { marginTop: 6, fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.primaryMid },
  dayRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  dim: { opacity: 0.5 },
  dayName: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.ink },
  dayMeta: { marginTop: 2, fontFamily: fonts.body, fontSize: 11, color: colors.mutedLight },
  dayRight: { alignItems: 'flex-end' },
  dayAmount: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.ink },
});
