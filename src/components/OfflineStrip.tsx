import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import { useOnlineStatus } from '../utils/useOnlineStatus';

/** A slim reminder on the Orders tab while the kitchen has switched itself Offline (no new orders come in). Hidden otherwise. */
export default function OfflineStrip() {
  const { profile, busy, toggle } = useOnlineStatus();
  if (!profile || profile.online !== false) return null;
  return (
    <View style={styles.bar}>
      <View style={styles.dot} />
      <Text style={styles.text}>You’re Offline — no new orders</Text>
      <Pressable onPress={busy ? undefined : () => toggle(true)} hitSlop={8} style={styles.btn}>
        <Text style={styles.btnText}>Go online</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { marginHorizontal: 20, marginBottom: 10, paddingVertical: 8, paddingLeft: 12, paddingRight: 8, borderRadius: 12, borderWidth: 1, borderColor: '#E3A9A9', backgroundColor: status.newBg, flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: status.alert },
  text: { flex: 1, fontFamily: fonts.bodyExtraBold, fontSize: 12.5, color: status.newText },
  btn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, backgroundColor: colors.primary },
  btnText: { fontFamily: fonts.bodyExtraBold, fontSize: 12, color: colors.surfaceCream },
});
