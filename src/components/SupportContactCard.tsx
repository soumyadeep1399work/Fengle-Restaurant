import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import { fetchSupportContact } from '../api/support';
import { SupportContact } from '../types';

const digits = (v: string) => v.replace(/[^\d+]/g, '');

/**
 * Fengle's phone / WhatsApp / email, as set by Fengle on the server (public, so it also works on the login screen).
 * Shows only what is set; if nothing is, says so and points to raising a complaint instead.
 */
export default function SupportContactCard({ onRaiseComplaint }: { onRaiseComplaint?: () => void }) {
  const [contact, setContact] = useState<SupportContact | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchSupportContact()
      .then((c) => !cancelled && setContact(c))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const open = (url: string) => Linking.openURL(url).catch(() => {});

  if (!contact && !failed) return <ActivityIndicator style={styles.loading} color={colors.primary} />;

  const rows: { label: string; value: string; onPress: () => void }[] = [];
  if (contact?.phone) rows.push({ label: 'Call Fengle', value: contact.phone, onPress: () => open(`tel:${digits(contact.phone!)}`) });
  if (contact?.whatsapp) {
    rows.push({ label: 'WhatsApp', value: contact.whatsapp, onPress: () => open(`https://wa.me/${digits(contact.whatsapp!).replace('+', '')}`) });
  }
  if (contact?.email) rows.push({ label: 'Email', value: contact.email, onPress: () => open(`mailto:${contact.email}`) });

  return (
    <View style={styles.box}>
      {rows.map((r) => (
        <Pressable key={r.label} onPress={r.onPress} style={styles.row} accessibilityRole="link">
          <Text style={styles.rowLabel}>{r.label}</Text>
          <Text style={styles.rowValue}>{r.value}</Text>
        </Pressable>
      ))}
      {!!contact?.hours && <Text style={styles.hours}>{contact.hours}</Text>}
      {rows.length === 0 && (
        <Text style={styles.empty}>
          {failed ? 'Couldn’t load Fengle’s contact details. Check your connection and try again.' : 'Fengle’s contact details aren’t set up yet.'}
          {onRaiseComplaint ? ' Raise a complaint and the Fengle team will reply here.' : ''}
        </Text>
      )}
      {rows.length === 0 && !!onRaiseComplaint && (
        <Text style={styles.link} onPress={onRaiseComplaint}>
          Raise a complaint ›
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { marginVertical: 14 },
  box: { marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.borderLight },
  rowLabel: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.primaryMid },
  rowValue: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.ink },
  hours: { marginTop: 4, fontFamily: fonts.body, fontSize: 12, color: colors.mutedLight },
  empty: { paddingTop: 10, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
  link: { marginTop: 8, fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.primaryMid },
});
