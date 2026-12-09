import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { colors, fonts, status } from '../theme';
import AppIcon from '../components/AppIcon';
import SubScreen from '../components/SubScreen';
import { usePermissions } from '../context/AuthContext';
import { AlertReadiness, checkAlertReadiness } from '../utils/orderAlert';

const ACCOUNT_DELETION_URL = 'https://fengle.in/data-deletion.html';

function Row({ title, hint, danger, onPress }: { title: string; hint?: string; danger?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={styles.row}>
      <View style={styles.flex}>
        <Text style={[styles.rowTitle, danger && { color: status.alert }]}>{title}</Text>
        {!!hint && <Text style={styles.rowHint}>{hint}</Text>}
      </View>
      {!!onPress && <AppIcon name="chevronRight" size={16} color={colors.faint} />}
    </Pressable>
  );
}

/** App settings: whether new-order alarms can ring, the app version, and the account deletion request page. */
export default function SettingsScreen({ onBack }: { onBack: () => void }) {
  const [alerts, setAlerts] = useState<AlertReadiness | null>(null);
  const { isOwner } = usePermissions();

  const check = useCallback(async () => {
    try {
      setAlerts(await checkAlertReadiness());
    } catch {
      /* advisory only */
    }
  }, []);

  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check(); // back from system settings
    });
    return () => sub.remove();
  }, [check]);

  const version = Constants.expoConfig?.version ?? '';
  const build = Constants.expoConfig?.android?.versionCode;
  const alertsOn = alerts?.ready === true;

  return (
    <SubScreen title="Settings" onBack={onBack}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        <Text style={styles.section}>New-order alerts</Text>
        <View style={styles.card}>
          <Row
            title={alerts === null ? 'Checking…' : alertsOn ? 'Alerts are on' : 'Alerts are off'}
            hint={
              alerts === null
                ? undefined
                : alertsOn
                  ? 'New orders will ring loudly, even when the app is closed.'
                  : alerts.reason === 'permission'
                    ? 'Notifications are blocked. Tap to allow them, or new orders will arrive silently.'
                    : 'The new-order sound is turned down. Tap to turn it up in system settings.'
            }
            onPress={() => Linking.openSettings().catch(() => {})}
          />
        </View>

        <Text style={styles.section}>About</Text>
        <View style={styles.card}>
          <Row title="App version" hint={version ? `${version}${build ? ` (${build})` : ''}` : undefined} />
          {isOwner && <Row title="Request account deletion" onPress={() => Linking.openURL(ACCOUNT_DELETION_URL).catch(() => {})} />}
        </View>
      </ScrollView>
    </SubScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 110 },
  section: { marginTop: 12, marginBottom: 8, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight },
  card: { borderRadius: 16, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  rowTitle: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink },
  rowHint: { marginTop: 3, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
});
