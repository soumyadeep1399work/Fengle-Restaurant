import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import AppIcon from '../components/AppIcon';
import SubScreen from '../components/SubScreen';
import { fetchAvailabilityHistory, setClosure } from '../api/availability';
import { AvailabilityEvent } from '../types';
import { showError } from '../utils/actions';
import { formatClock, formatDay } from '../utils/time';
import { hoursText, useOnlineStatus } from '../utils/useOnlineStatus';
import { usePullRefresh } from '../utils/usePullRefresh';

const CLOSE_OPTIONS: { label: string; hours: number }[] = [
  { label: '1 hour', hours: 1 },
  { label: '3 hours', hours: 3 },
  { label: '6 hours', hours: 6 },
  { label: '1 day', hours: 24 },
  { label: '3 days', hours: 72 },
  { label: '7 days', hours: 168 },
];

const whenText = (iso: string) => `${formatDay(iso)}, ${formatClock(iso) ?? ''}`;
const SOURCE_TEXT: Record<AvailabilityEvent['source'], string> = { kitchen: 'by you', admin: 'by Fengle', closure: 'temporary closure' };

/** Restaurant Availability: the Online/Offline switch, a temporary closure, the Fengle-set hours and the status history. */
export default function AvailabilityScreen({ onBack }: { onBack: () => void }) {
  const { profile, busy, reload, toggle } = useOnlineStatus();
  const pullRefresh = usePullRefresh(reload);
  const online = profile?.online ?? null;
  const hours = hoursText(profile);
  const outsideHours = online === true && !!hours && profile?.isOpenNow === false;

  const [history, setHistory] = useState<AvailabilityEvent[] | null>(null);
  const [closeFor, setCloseFor] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [closing, setClosing] = useState(false);
  const closure = profile?.closure ?? null;

  const loadHistory = useCallback(async () => {
    try {
      setHistory(await fetchAvailabilityHistory(20));
    } catch {
      setHistory([]);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Pulling to refresh reloads the history too.
  const refreshAll = useCallback(() => Promise.all([reload(), loadHistory()]), [reload, loadHistory]);
  const pullRefreshAll = usePullRefresh(refreshAll);

  async function startClosure() {
    if (closeFor == null) return;
    setClosing(true);
    try {
      await setClosure({ until: new Date(Date.now() + closeFor * 3600000).toISOString(), ...(reason.trim() ? { reason: reason.trim() } : {}) });
      setCloseFor(null);
      setReason('');
      await refreshAll();
    } catch (e) {
      showError(e);
    } finally {
      setClosing(false);
    }
  }

  function cancelClosure() {
    Alert.alert('Reopen now?', 'Your kitchen will start taking orders again straight away.', [
      { text: 'Keep closed', style: 'cancel' },
      {
        text: 'Reopen',
        onPress: async () => {
          try {
            await setClosure(null);
            await refreshAll();
          } catch (e) {
            showError(e);
          }
        },
      },
    ]);
  }

  return (
    <SubScreen title="Restaurant Availability" onBack={onBack}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefreshAll}>
        <Text style={styles.section}>Current Status</Text>
        {online === null ? (
          <Text style={styles.note}>{profile ? 'The Online/Offline switch isn’t available yet.' : 'Loading…'}</Text>
        ) : (
          <View style={[styles.status, online ? styles.statusOn : styles.statusOff]}>
            <View style={[styles.dot, { backgroundColor: online ? colors.veg : status.alert }]} />
            <View style={styles.flex}>
              <Text style={[styles.statusTitle, { color: online ? status.doneText : status.newText }]}>{online ? 'ONLINE' : 'OFFLINE'}</Text>
              <Text style={styles.statusSub}>
                {!online ? 'Customers can’t order from you right now.' : outsideHours ? 'Outside your service hours, so no new orders until they start.' : 'Accepting Orders'}
              </Text>
            </View>
            <Switch
              value={online}
              onValueChange={toggle}
              disabled={busy}
              trackColor={{ false: status.trackOff, true: colors.veg }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Online or offline"
            />
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.cardIcon}>
            <AppIcon name="clock" size={18} color={colors.primaryMid} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>Operating Hours</Text>
            <Text style={styles.cardValue}>{hours ?? 'Open all day'}</Text>
          </View>
        </View>
        {closure ? (
          <View style={styles.closed}>
            <Text style={styles.closedTitle}>{closure.active ? 'Temporarily closed' : 'Closure scheduled'}</Text>
            <Text style={styles.closedSub}>
              {closure.active ? `Reopens ${whenText(closure.until)}` : `${whenText(closure.from)} → ${whenText(closure.until)}`}
              {closure.reason ? `\n${closure.reason}` : ''}
            </Text>
            <Pressable onPress={cancelClosure} style={styles.reopen}>
              <Text style={styles.reopenText}>{closure.active ? 'Reopen now' : 'Cancel closure'}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.card2}>
            <Text style={styles.cardTitle}>Close for a while</Text>
            <Text style={styles.cardValue}>Going on a break? Customers can’t order until the time you choose, then you reopen by yourself.</Text>
            <View style={styles.chips}>
              {CLOSE_OPTIONS.map((o) => {
                const on = closeFor === o.hours;
                return (
                  <Pressable key={o.hours} onPress={() => setCloseFor(on ? null : o.hours)} style={[styles.chip, on && styles.chipOn]}>
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{o.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            {closeFor != null && (
              <>
                <TextInput value={reason} onChangeText={setReason} placeholder="Reason (optional)" placeholderTextColor={colors.faint} maxLength={200} style={styles.reason} />
                <Pressable onPress={startClosure} disabled={closing} style={[styles.closeBtn, closing && { opacity: 0.6 }]}>
                  {closing ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.closeBtnText}>Close kitchen now</Text>}
                </Pressable>
              </>
            )}
          </View>
        )}

        <Text style={styles.note}>Your service hours are set by Fengle. To change them, contact Fengle Partner Support.</Text>
        <Text style={styles.note}>Going Offline stops new orders straight away. Orders you have already accepted still need to be prepared.</Text>

        <Text style={[styles.section, { marginTop: 22 }]}>Status History</Text>
        {!history && <ActivityIndicator color={colors.primary} />}
        {history && history.length === 0 && <Text style={styles.note}>No changes recorded yet.</Text>}
        {history?.map((h) => (
          <View key={h.id} style={styles.histRow}>
            <View style={[styles.histDot, { backgroundColor: h.online ? colors.veg : status.alert }]} />
            <View style={styles.flex}>
              <Text style={styles.histTitle}>
                {h.online ? 'Went online' : 'Went offline'} <Text style={styles.histBy}>({h.by ? `${SOURCE_TEXT[h.source]} · ${h.by}` : SOURCE_TEXT[h.source]})</Text>
              </Text>
              {!!h.note && <Text style={styles.histNote}>{h.note}</Text>}
            </View>
            <Text style={styles.histWhen}>{whenText(h.at)}</Text>
          </View>
        ))}
      </ScrollView>
    </SubScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 110 },
  section: { marginTop: 4, marginBottom: 10, fontFamily: fonts.heading, fontSize: 16, color: colors.ink },
  status: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1 },
  statusOn: { backgroundColor: status.doneBg, borderColor: '#BFDCCA' },
  statusOff: { backgroundColor: status.newBg, borderColor: '#E3A9A9' },
  dot: { width: 12, height: 12, borderRadius: 6 },
  statusTitle: { fontFamily: fonts.heading, fontSize: 18, letterSpacing: 0.3 },
  statusSub: { marginTop: 2, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 17, color: colors.body },
  card: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  cardIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink },
  cardValue: { marginTop: 2, fontFamily: fonts.body, fontSize: 13, color: colors.bodyMuted },
  card2: { marginTop: 14, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.white },
  chipOn: { borderColor: colors.primaryMid, backgroundColor: colors.primaryTint },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.body },
  chipTextOn: { color: colors.primaryMid },
  reason: { marginTop: 12, height: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.borderAlt, paddingHorizontal: 12, fontFamily: fonts.body, fontSize: 14, color: colors.ink },
  closeBtn: { marginTop: 12, height: 46, borderRadius: 14, backgroundColor: status.alert, alignItems: 'center', justifyContent: 'center' },
  closeBtnText: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: '#FFFFFF' },
  closed: { marginTop: 14, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: '#E3A9A9', backgroundColor: status.newBg },
  closedTitle: { fontFamily: fonts.heading, fontSize: 16, color: status.newText },
  closedSub: { marginTop: 4, fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.body },
  reopen: { marginTop: 12, height: 42, borderRadius: 12, borderWidth: 1.5, borderColor: colors.primaryMid, alignItems: 'center', justifyContent: 'center' },
  reopenText: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.primaryMid },
  histRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  histDot: { width: 9, height: 9, borderRadius: 5, marginTop: 5 },
  histTitle: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.ink },
  histBy: { fontFamily: fonts.body, color: colors.mutedLight },
  histNote: { marginTop: 2, fontFamily: fonts.body, fontSize: 12, color: colors.bodyMuted },
  histWhen: { fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight },
  note: { marginTop: 12, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
});
