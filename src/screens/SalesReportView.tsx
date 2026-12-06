import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, status } from '../theme';
import Button from '../components/Button';
import DatePickerSheet from '../components/DatePickerSheet';
import DownloadButtons from '../components/DownloadButtons';
import { fetchSales } from '../api/sales';
import { SalesPeriod, SalesReport } from '../types';
import { formatMoney } from '../utils/money';
import { usePullRefresh } from '../utils/usePullRefresh';
import { addDays, changeText, periodLabel, previousLabel, shortDayLabel, todayYmd } from '../utils/salesDates';

const PERIODS: { key: SalesPeriod; label: string }[] = [
  { key: 'day', label: 'Daily' },
  { key: 'week', label: 'Weekly' },
  { key: 'month', label: 'Monthly' },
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

/** Daily / weekly / monthly sales and earnings, with a date picker, the comparison with the previous period and a day-wise breakdown. */
export default function SalesReportView() {
  const [period, setPeriod] = useState<SalesPeriod>('day');
  const [date, setDate] = useState(todayYmd());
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
  const today = todayYmd();
  const canGoNext = !!shown && shown.to < today;
  const s = shown?.summary;
  const p = shown?.previous;

  function pickPeriod(next: SalesPeriod) {
    if (next === period) return;
    setPeriod(next);
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
      <View style={styles.segments}>
        {PERIODS.map((x) => (
          <Pressable key={x.key} onPress={() => pickPeriod(x.key)} style={[styles.segment, x.key === period && styles.segmentOn]}>
            <Text style={[styles.segmentText, x.key === period && styles.segmentTextOn]}>{x.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.nav}>
        <Pressable onPress={() => shown && setDate(addDays(shown.from, -1))} disabled={!shown} hitSlop={8} style={styles.navArrow}>
          <Text style={styles.navArrowText}>‹</Text>
        </Pressable>
        <Pressable onPress={() => setPicking(true)} style={styles.navLabel}>
          <Text style={styles.navLabelText}>{shown ? periodLabel(period, shown.from, shown.to) : '…'}</Text>
          <Text style={styles.navHint}>Tap to choose a date</Text>
        </Pressable>
        <Pressable onPress={() => canGoNext && shown && setDate(addDays(shown.to, 1))} disabled={!canGoNext} hitSlop={8} style={styles.navArrow}>
          <Text style={[styles.navArrowText, !canGoNext && styles.off]}>›</Text>
        </Pressable>
      </View>

      {state === 'loading' && !shown && <ActivityIndicator style={styles.state} color={colors.primary} />}
      {state === 'error' && !shown && (
        <View style={styles.state}>
          <Text style={styles.stateText}>Couldn’t load your sales. Check your connection and try again.</Text>
          <Button label="Try again" height={42} onPress={load} style={styles.retry} />
        </View>
      )}

      {shown && s && p && (
        <>
          <LinearGradient colors={[colors.primary, '#2F0F6B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <Text style={styles.heroLabel}>Net payable</Text>
            <Text style={styles.heroValue}>{formatMoney(s.netPayable)}</Text>
            <Text style={styles.heroSub}>{orders(s.ordersCompleted)} completed</Text>
          </LinearGradient>

          <Text style={styles.sectionLabel}>{period === 'day' ? 'Day-wise analysis' : 'Summary'}</Text>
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

          {period !== 'day' && (
            <>
              <Text style={styles.sectionLabel}>Day by day</Text>
              {shown.days.map((d) => {
                const quiet = d.ordersReceived === 0 && d.ordersCompleted === 0 && d.ordersCancelled === 0;
                return (
                  <Pressable key={d.date} onPress={() => { setPeriod('day'); setDate(d.date); }} style={[styles.dayRow, quiet && styles.dim]}>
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

          <Text style={styles.sectionLabel}>Download this report</Text>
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
  segments: { flexDirection: 'row', padding: 4, borderRadius: 12, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.borderAlt },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 9 },
  segmentOn: { backgroundColor: colors.primaryMid },
  segmentText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.bodyMuted },
  segmentTextOn: { color: colors.surface },
  nav: { marginTop: 14, flexDirection: 'row', alignItems: 'center' },
  navArrow: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  navArrowText: { fontFamily: fonts.bodyExtraBold, fontSize: 26, color: colors.primaryMid },
  off: { opacity: 0.25 },
  navLabel: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  navLabelText: { fontFamily: fonts.bodyExtraBold, fontSize: 15, color: colors.ink },
  navHint: { marginTop: 1, fontFamily: fonts.body, fontSize: 11, color: colors.mutedLight },
  state: { padding: 28, alignItems: 'center' },
  stateText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.bodyMuted, textAlign: 'center' },
  retry: { marginTop: 12, paddingHorizontal: 24 },
  hero: { marginTop: 10, borderRadius: 16, padding: 20 },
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
  change: { fontFamily: fonts.bodyExtraBold, fontSize: 12.5, textAlign: 'right' },
  dayRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  dim: { opacity: 0.5 },
  dayName: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.ink },
  dayMeta: { marginTop: 2, fontFamily: fonts.body, fontSize: 11, color: colors.mutedLight },
  dayRight: { alignItems: 'flex-end' },
  dayAmount: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.ink },
});
