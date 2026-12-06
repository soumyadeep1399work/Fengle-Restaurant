import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, StyleSheet, Switch, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import { fetchRestaurantProfile, setOnline } from '../api/menu';
import { RestaurantProfile } from '../types';
import { showError } from '../utils/actions';

/** "22:00" -> "10:00 PM" */
function clock12(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/**
 * The kitchen's own Online/Offline switch, for the moments it can't take orders (a break, no staff or ingredients, an overloaded
 * kitchen). Offline kitchens get no new orders; orders already received still have to be handled. Hidden until the backend
 * reports the switch, so an older server just shows nothing.
 */
export default function OnlineSwitch() {
  const [profile, setProfile] = useState<RestaurantProfile | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const p = await fetchRestaurantProfile();
      if (p) setProfile(p);
    } catch {
      /* keep whatever was showing */
    }
  }, []);

  useEffect(() => {
    load();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') load();
    });
    return () => sub.remove();
  }, [load]);

  async function change(next: boolean) {
    setBusy(true);
    try {
      setProfile(await setOnline(next));
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  }

  function onToggle(next: boolean) {
    if (next) return change(true);
    Alert.alert('Go offline?', 'You won’t get any new orders until you switch back to Online. Orders you have already received still need to be handled.', [
      { text: 'Stay online', style: 'cancel' },
      { text: 'Go offline', style: 'destructive', onPress: () => change(false) },
    ]);
  }

  if (!profile || profile.online === null) return null;

  const online = profile.online;
  const hasHours = !!profile.opensAt && !!profile.closesAt;
  const outsideHours = online && hasHours && !profile.isOpenNow;
  const hours = hasHours ? `Service hours ${clock12(profile.opensAt!)} – ${clock12(profile.closesAt!)}` : null;

  let detail: string;
  if (!online) detail = 'Customers can’t order from you right now.';
  else if (outsideHours) detail = `Outside your service hours, so no new orders until ${clock12(profile.opensAt!)}.`;
  else detail = 'Receiving new orders.';

  return (
    <View style={[styles.bar, online ? styles.barOn : styles.barOff]}>
      <View style={[styles.dot, { backgroundColor: online ? colors.veg : status.alert }]} />
      <View style={styles.flex}>
        <Text style={[styles.title, { color: online ? status.doneText : status.newText }]}>{online ? 'You’re Online' : 'You’re Offline'}</Text>
        <Text style={styles.detail}>{detail}</Text>
        {!!hours && <Text style={styles.hours}>{hours}</Text>}
      </View>
      <Switch
        value={online}
        onValueChange={onToggle}
        disabled={busy}
        trackColor={{ false: status.trackOff, true: colors.veg }}
        thumbColor="#FFFFFF"
        accessibilityLabel="Online or offline"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bar: { marginHorizontal: 20, marginBottom: 12, paddingVertical: 10, paddingLeft: 14, paddingRight: 10, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  barOn: { backgroundColor: status.doneBg, borderColor: '#BFDCCA' },
  barOff: { backgroundColor: status.newBg, borderColor: '#E3A9A9' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  title: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5 },
  detail: { marginTop: 1, fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.body },
  hours: { marginTop: 2, fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight },
});
