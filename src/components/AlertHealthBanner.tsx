import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import { AlertReadiness, checkAlertReadiness } from '../utils/orderAlert';

/**
 * A new order can only wake the phone if notifications are allowed and the order channel isn't turned down in system
 * settings. If either is off, say so and take the owner to settings: otherwise orders would arrive silently.
 */
export default function AlertHealthBanner() {
  const [state, setState] = useState<AlertReadiness>({ ready: true });

  const check = useCallback(async () => {
    try {
      setState(await checkAlertReadiness());
    } catch {
      /* advisory only */
    }
  }, []);

  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check(); // they come back from system settings
    });
    return () => sub.remove();
  }, [check]);

  if (state.ready) return null;
  const body =
    state.reason === 'permission'
      ? 'Notifications are off for Fengle Business, so new orders won’t make a sound while the app is closed.'
      : 'The “New orders” alarm is turned down in your phone’s settings, so new orders may arrive silently.';

  return (
    <Pressable onPress={() => Linking.openSettings().catch(() => {})} style={styles.banner} accessibilityRole="button">
      <View style={styles.bar} />
      <View style={styles.flex}>
        <Text style={styles.title}>Turn on the new-order alarm</Text>
        <Text style={styles.body}>{body}</Text>
        <Text style={styles.link}>Open settings ›</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  banner: { marginHorizontal: 20, marginBottom: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E3A9A9', backgroundColor: status.newBg, flexDirection: 'row', overflow: 'hidden' },
  bar: { width: 4, backgroundColor: status.alert },
  title: { marginTop: 10, marginHorizontal: 12, fontFamily: fonts.bodyExtraBold, fontSize: 12.5, color: status.newText },
  body: { marginTop: 2, marginHorizontal: 12, fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.body },
  link: { marginTop: 6, marginBottom: 10, marginHorizontal: 12, fontFamily: fonts.bodyExtraBold, fontSize: 12, color: status.newText },
});
