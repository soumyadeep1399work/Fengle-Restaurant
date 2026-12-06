import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

// A NEW channel id (not "orders"): Android freezes a channel's sound and importance after it is first created, so the
// loud alarm can't be added to the old one on phones that already have the app. The backend sends new-order pushes
// (and their reminders) to this channel; older builds without it fall back to "orders".
export const ORDER_ALERT_CHANNEL_ID = 'new-orders';
export const ORDER_ALERT_SOUND = 'new_order.wav'; // assets/sounds, copied into the app by the expo-notifications plugin

/** Creates the loud-alarm channel: highest importance, alarm audio stream, a long siren and a strong buzz, visible on the lock screen. */
export async function setupOrderAlertChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ORDER_ALERT_CHANNEL_ID, {
    name: 'New orders (loud alarm)',
    description: 'A loud alarm that repeats until you respond to a new order.',
    importance: Notifications.AndroidImportance.MAX,
    sound: ORDER_ALERT_SOUND,
    // The alarm stream keeps sounding when the phone is on silent, which is why it is used instead of the notification stream.
    audioAttributes: {
      usage: Notifications.AndroidAudioUsage.ALARM,
      contentType: Notifications.AndroidAudioContentType.SONIFICATION,
    },
    vibrationPattern: [0, 800, 400, 800, 400, 800],
    enableVibrate: true,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    bypassDnd: true, // only takes effect if the owner allows Do Not Disturb access; harmless otherwise
    showBadge: true,
  });
}

/** Clears the order notifications from the shade (and so ends any alert still playing). */
export function clearOrderNotifications(): void {
  Notifications.dismissAllNotificationsAsync().catch(() => {});
}

export type AlertReadiness = { ready: true } | { ready: false; reason: 'permission' | 'muted' };

/**
 * Whether a new order can actually make noise on this phone: notifications allowed, and the owner hasn't turned the order
 * channel down or silent in system settings (which Android lets them do, and the app can't undo).
 */
export async function checkAlertReadiness(): Promise<AlertReadiness> {
  if (Platform.OS !== 'android') return { ready: true };
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return { ready: false, reason: 'permission' };
  const channel = await Notifications.getNotificationChannelAsync(ORDER_ALERT_CHANNEL_ID);
  if (!channel) return { ready: true }; // not created yet (Expo Go / first launch before registration): nothing to warn about
  const loud = channel.importance >= Notifications.AndroidImportance.HIGH && channel.sound !== null;
  return loud ? { ready: true } : { ready: false, reason: 'muted' };
}
