import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import Button from '../components/Button';
import SupportContactCard from '../components/SupportContactCard';
import { fetchTickets } from '../api/support';
import { SupportTicket } from '../types';
import { categoryLabel, stamp, statusColors, statusLabel } from '../utils/support';
import SupportNewScreen from './SupportNewScreen';
import SupportTicketScreen from './SupportTicketScreen';

type Route = { name: 'hub' } | { name: 'new' } | { name: 'list' } | { name: 'ticket'; id: number };

/**
 * Fengle Partner Support: contact Fengle, raise a complaint, and follow your complaints (status, Fengle's replies and
 * screenshots). Sub-screens are kept inside this component so the phone's back button steps back through them.
 */
export default function SupportScreen({ onExit }: { onExit: () => void }) {
  const [route, setRoute] = useState<Route>({ name: 'hub' });
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [showContact, setShowContact] = useState(false);

  const load = useCallback(async () => {
    try {
      setTickets(await fetchTickets());
      setState('ready');
    } catch {
      setState((s) => (s === 'ready' ? s : 'error'));
    }
  }, []);

  // Reload whenever we land back on the hub or the list (a reply may have come in, or a complaint was just sent).
  useEffect(() => {
    if (route.name === 'hub' || route.name === 'list') load();
  }, [route.name, load]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (route.name === 'hub') onExit();
      else if (route.name === 'ticket') setRoute({ name: 'list' });
      else setRoute({ name: 'hub' });
      return true;
    });
    return () => sub.remove();
  }, [route, onExit]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  if (route.name === 'new') {
    return <SupportNewScreen onBack={() => setRoute({ name: 'hub' })} onCreated={(t) => setRoute({ name: 'ticket', id: t.id })} />;
  }
  if (route.name === 'ticket') {
    return <SupportTicketScreen ticketId={route.id} onBack={() => setRoute({ name: 'list' })} />;
  }

  const waiting = tickets.filter((t) => t.status !== 'resolved' && t.lastMessageBy === 'admin').length;

  if (route.name === 'list') {
    return (
      <View style={styles.flex}>
        <View style={styles.listTop}>
          <Pressable onPress={() => setRoute({ name: 'hub' })} hitSlop={10} style={styles.back}>
            <Text style={styles.backText}>‹ Back</Text>
          </Pressable>
          <Text style={styles.title}>My complaints</Text>
        </View>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
        >
          {state === 'loading' && <ActivityIndicator style={styles.state} color={colors.primary} />}
          {state === 'error' && (
            <View style={styles.state}>
              <Text style={styles.stateText}>Couldn’t load your complaints. Check your connection and try again.</Text>
              <Button label="Try again" height={42} onPress={load} style={styles.retry} />
            </View>
          )}
          {state === 'ready' && tickets.length === 0 && <Text style={[styles.stateText, styles.state]}>No complaints yet.</Text>}
          {tickets.map((t) => {
            const c = statusColors(t.status);
            const fengleReplied = t.lastMessageBy === 'admin' && t.status !== 'resolved';
            return (
              <Pressable key={t.id} onPress={() => setRoute({ name: 'ticket', id: t.id })} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.ref}>{t.reference}</Text>
                  <View style={[styles.chip, { backgroundColor: c.bg }]}>
                    <Text style={[styles.chipText, { color: c.fg }]}>{statusLabel(t.status)}</Text>
                  </View>
                </View>
                <Text style={styles.cardCategory}>
                  {categoryLabel(t.category)}
                  {t.orderId ? ` · Order #${t.orderId}` : ''}
                </Text>
                <Text style={styles.cardMessage} numberOfLines={2}>
                  {t.message}
                </Text>
                <View style={styles.cardBottom}>
                  <Text style={styles.cardDate}>{stamp(t.lastMessageAt ?? t.createdAt)}</Text>
                  {fengleReplied && <Text style={styles.replied}>Fengle replied</Text>}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
    >
      <Pressable onPress={onExit} hitSlop={10} style={styles.back}>
        <Text style={styles.backText}>‹ Back</Text>
      </Pressable>
      <Text style={styles.title}>Fengle Partner Support</Text>
      <Text style={styles.subtitle}>How can we help your restaurant?</Text>

      <Pressable onPress={() => setShowContact((v) => !v)} style={styles.option}>
        <View style={styles.flex}>
          <Text style={styles.optionTitle}>Contact Support</Text>
          <Text style={styles.optionBody}>Get assistance from the Fengle team.</Text>
        </View>
        <Text style={styles.chevron}>{showContact ? '⌃' : '›'}</Text>
      </Pressable>
      {showContact && (
        <View style={styles.contactBox}>
          <SupportContactCard onRaiseComplaint={() => setRoute({ name: 'new' })} />
        </View>
      )}

      <Pressable onPress={() => setRoute({ name: 'new' })} style={styles.option}>
        <View style={styles.flex}>
          <Text style={styles.optionTitle}>Raise a Complaint</Text>
          <Text style={styles.optionBody}>Submit a new complaint or technical issue.</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>

      <Pressable onPress={() => setRoute({ name: 'list' })} style={styles.option}>
        <View style={styles.flex}>
          <Text style={styles.optionTitle}>My Complaints</Text>
          <Text style={styles.optionBody}>Track previously submitted complaints.</Text>
          {waiting > 0 && <Text style={styles.replied}>{waiting === 1 ? 'Fengle replied to 1 complaint' : `Fengle replied to ${waiting} complaints`}</Text>}
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 120 },
  listTop: { paddingHorizontal: 20, paddingBottom: 4 },
  back: { alignSelf: 'flex-start', paddingVertical: 4, marginBottom: 6 },
  backText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.primaryMid },
  title: { fontFamily: fonts.heading, fontSize: 22, letterSpacing: -0.5, color: colors.ink },
  subtitle: { marginTop: 6, fontFamily: fonts.body, fontSize: 13.5, color: colors.bodyMuted },
  option: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surfaceAlt },
  optionTitle: { fontFamily: fonts.bodyExtraBold, fontSize: 15, color: colors.ink },
  optionBody: { marginTop: 3, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
  chevron: { fontSize: 18, color: colors.faint },
  contactBox: { marginTop: -4, paddingHorizontal: 16, paddingBottom: 6, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  replied: { marginTop: 6, fontFamily: fonts.bodyExtraBold, fontSize: 12, color: status.alert },
  state: { padding: 28, alignItems: 'center' },
  stateText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.bodyMuted, textAlign: 'center' },
  retry: { marginTop: 12, paddingHorizontal: 24 },
  card: { marginBottom: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surfaceAlt },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ref: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: colors.ink },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  chipText: { fontFamily: fonts.bodyExtraBold, fontSize: 11.5 },
  cardCategory: { marginTop: 6, fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.primaryMid },
  cardMessage: { marginTop: 4, fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.body },
  cardBottom: { marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardDate: { fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight },
});
