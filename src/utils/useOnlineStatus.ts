import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { fetchRestaurantProfile, setOnline } from '../api/menu';
import { RestaurantProfile } from '../types';
import { showError } from './actions';

/** "22:00" -> "10:00 PM" */
export function clock12(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** "10:00 AM – 10:00 PM", or null while the kitchen has no service window (open all day). */
export function hoursText(p: Pick<RestaurantProfile, 'opensAt' | 'closesAt'> | null): string | null {
  return p?.opensAt && p?.closesAt ? `${clock12(p.opensAt)} – ${clock12(p.closesAt)}` : null;
}

/**
 * The kitchen's own Online/Offline switch, shared by every screen that shows it. Offline kitchens get no new orders; orders
 * already received still have to be handled. `profile.online` is null until the backend reports the switch (older server).
 */
export function useOnlineStatus() {
  const [profile, setProfile] = useState<RestaurantProfile | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    try {
      const p = await fetchRestaurantProfile();
      if (p) setProfile(p);
    } catch {
      /* keep whatever was showing */
    }
  }, []);

  useEffect(() => {
    reload();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') reload();
    });
    return () => sub.remove();
  }, [reload]);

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

  /** Going online is immediate; going offline asks first. */
  function toggle(next: boolean) {
    if (next) return change(true);
    Alert.alert('Go offline?', 'You won’t get any new orders until you switch back to Online. Orders you have already received still need to be handled.', [
      { text: 'Stay online', style: 'cancel' },
      { text: 'Go offline', style: 'destructive', onPress: () => change(false) },
    ]);
  }

  return { profile, busy, reload, toggle };
}
