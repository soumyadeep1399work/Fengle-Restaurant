import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import Button from '../components/Button';
import DownloadButtons from '../components/DownloadButtons';
import { fetchPayouts } from '../api/sales';
import { Payouts } from '../types';
import { formatMoney } from '../utils/money';
import { usePullRefresh } from '../utils/usePullRefresh';
import { addDays, todayYmd } from '../utils/salesDates';
import { stamp } from '../utils/support';
import { formatFullDate } from '../utils/time';

const METHOD: Record<string, string> = { bank_transfer: 'Bank transfer', upi: 'UPI', cash: 'Cash', other: 'Other' };
const STATUS_TEXT: Record<Payouts['status'], string> = { settled: 'All settled', due: 'Payment due', advance: 'Paid in advance' };

const signed = (n: number) => `${n < 0 ? '−' : '+'}${formatMoney(Math.abs(n))}`;

function Tile({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'warn' }) {
  return (
    <View style={[styles.tile, tone === 'warn' && styles.tileWarn, tone === 'good' && styles.tileGood]}>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={styles.tileValue}>{value}</Text>
    </View>
  );
}

/** What Fengle owes the kitchen, what has been paid (with the bank reference), what is pending, and a statement for every payment. */
export default function PayoutsView() {
  const [data, setData] = useState<Payouts | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const load = useCallback(async () => {
    try {
      setData(await fetchPayouts());
      setState('ready');
    } catch {
      setState((s) => (s === 'ready' ? s : 'error'));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pullRefresh = usePullRefresh(load);
  const today = todayYmd();

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
      {state === 'loading' && <ActivityIndicator style={styles.state} color={colors.primary} />}
      {state === 'error' && (
        <View style={styles.state}>
          <Text style={styles.stateText}>Couldn’t load your payouts. Check your connection and try again.</Text>
          <Button label="Try again" height={42} onPress={load} style={styles.retry} />
        </View>
      )}

      {data && (
        <>
          <View style={styles.tiles}>
            <Tile label="Total sales" value={formatMoney(data.totalSales)} />
            <Tile label="Total payable" value={formatMoney(data.totalPayable)} />
            <Tile label="Already paid" value={formatMoney(data.totalPaid)} tone="good" />
            <Tile label={data.status === 'advance' ? 'Paid ahead' : 'Pending'} value={formatMoney(Math.abs(data.pending))} tone={data.status === 'due' ? 'warn' : 'good'} />
          </View>
          <Text style={styles.statusLine}>
            {STATUS_TEXT[data.status]}
            {data.lastPaymentAt ? ` · Last payment ${formatFullDate(data.lastPaymentAt)}` : ' · No payment yet'}
          </Text>
          <Text style={styles.how}>
            Total payable = what you earned on delivered orders {data.totalAdjustments !== 0 ? `(${formatMoney(data.totalEarned)}) ` : ''}
            {data.totalAdjustments !== 0 ? `${signed(data.totalAdjustments)} adjustments. ` : ''}Pending = total payable − already paid.
          </Text>

          <Text style={styles.sectionLabel}>Settlement history</Text>
          {data.payments.length === 0 && <Text style={styles.empty}>No payments yet. Payments from Fengle will appear here with their bank reference.</Text>}
          {data.payments.map((p) => (
            <View key={p.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.cardAmount}>{formatMoney(p.amount)}</Text>
                <View style={styles.paid}>
                  <Text style={styles.paidText}>{p.status === 'paid' ? 'Paid' : p.status}</Text>
                </View>
              </View>
              <Text style={styles.cardMeta}>
                {stamp(p.paidAt)} · {METHOD[p.method] ?? p.method}
              </Text>
              {!!p.reference && <Text style={styles.cardRef}>Reference: {p.reference}</Text>}
              {!!p.notes && <Text style={styles.cardMeta}>{p.notes}</Text>}
              <View style={styles.cardActions}>
                <Text style={styles.cardActionLabel}>Statement</Text>
                <DownloadButtons compact request={{ kind: 'settlement', paymentId: p.id }} />
              </View>
            </View>
          ))}

          <Text style={styles.sectionLabel}>Deductions and adjustments</Text>
          {data.adjustments.length === 0 && <Text style={styles.empty}>No adjustments.</Text>}
          {data.adjustments.map((a) => (
            <View key={a.id} style={styles.adjRow}>
              <View style={styles.flex}>
                <Text style={styles.adjReason}>{a.reason}</Text>
                <Text style={styles.cardMeta}>
                  {formatFullDate(a.createdAt)}
                  {a.orderId ? ` · Order #${a.orderId}` : ''}
                </Text>
              </View>
              <Text style={[styles.adjAmount, { color: a.amount < 0 ? status.alert : colors.veg }]}>{signed(a.amount)}</Text>
            </View>
          ))}

          <Text style={styles.sectionLabel}>Full statement, last 90 days</Text>
          <DownloadButtons request={{ kind: 'ledger', from: addDays(today, -90), to: today }} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 110 },
  state: { padding: 28, alignItems: 'center' },
  stateText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.bodyMuted, textAlign: 'center' },
  retry: { marginTop: 12, paddingHorizontal: 24 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', flexGrow: 1, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surfaceAlt },
  tileGood: { backgroundColor: status.doneBg, borderColor: '#BFDCCA' },
  tileWarn: { backgroundColor: colors.goldChipBg, borderColor: '#EBD3A0' },
  tileLabel: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.mutedLight },
  tileValue: { marginTop: 6, fontFamily: fonts.heading, fontSize: 21, letterSpacing: -0.5, color: colors.ink },
  statusLine: { marginTop: 12, fontFamily: fonts.bodyExtraBold, fontSize: 12.5, color: colors.primaryMid },
  how: { marginTop: 6, fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.bodyMuted },
  sectionLabel: { marginTop: 24, marginBottom: 8, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight },
  empty: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.mutedLight },
  card: { marginBottom: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surfaceAlt },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardAmount: { fontFamily: fonts.heading, fontSize: 19, letterSpacing: -0.4, color: colors.ink },
  paid: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: status.doneBg },
  paidText: { fontFamily: fonts.bodyExtraBold, fontSize: 11.5, color: status.doneText },
  cardMeta: { marginTop: 4, fontFamily: fonts.body, fontSize: 12, color: colors.mutedLight },
  cardRef: { marginTop: 4, fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.body },
  cardActions: { marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardActionLabel: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.bodyMuted },
  adjRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  adjReason: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.ink },
  adjAmount: { fontFamily: fonts.bodyExtraBold, fontSize: 14 },
});
