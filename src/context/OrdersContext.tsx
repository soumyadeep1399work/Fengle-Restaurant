import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Vibration } from 'react-native';
import * as Notifications from 'expo-notifications';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { acceptOrder, acknowledgeOrder, fetchOrders, markReady, rejectOrder, startPreparing } from '../api/orders';
import { Order } from '../types';
import { clearOrderNotifications } from '../utils/orderAlert';

// Push (FCM) wakes the phone for a new order; polling is the backstop that finds orders while the app is open.
const POLL_MS = 8000;

interface OrdersContextValue {
  orders: Order[];
  /** True until the first load finishes. */
  loading: boolean;
  /** Set when the last refresh failed; cleared by the next success. */
  loadError: string | null;
  newOrders: Order[];
  activeOrders: Order[];
  historyOrders: Order[];
  /** New orders the kitchen has silenced ("Acknowledge") but not yet accepted or rejected. */
  ackedIds: Set<number>;
  /** True while a new order is waiting and nobody has acknowledged it: the phone keeps buzzing (the push siren rings with it). */
  alarmRinging: boolean;
  refresh: () => Promise<void>;
  accept: (id: number, unavailableItemIds?: number[]) => Promise<void>;
  reject: (id: number) => Promise<void>;
  /** The kitchen has seen the order and silenced the alarm. Never throws. */
  acknowledge: (id: number) => Promise<void>;
  markPreparing: (id: number) => Promise<void>;
  markOrderReady: (id: number) => Promise<void>;
}

const OrdersContext = createContext<OrdersContextValue | undefined>(undefined);

export function OrdersProvider({ children }: { children: React.ReactNode }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ackedIds, setAckedIds] = useState<Set<number>>(new Set());
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const next = await fetchOrders();
      setOrders(next);
      setLoadError(null);
      // Forget acknowledgements for orders that are no longer waiting (accepted, rejected or cancelled meanwhile).
      const stillNew = new Set(next.filter((o) => o.status === 'placed').map((o) => o.id));
      setAckedIds((s) => {
        const kept = [...s].filter((id) => stillNew.has(id));
        return kept.length === s.size ? s : new Set(kept);
      });
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load orders.');
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refresh();
    }, POLL_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [refresh]);

  // A push for a new order (or its reminder, or the rider arriving) refreshes straight away instead of waiting for the next poll,
  // so the new order / arrival time appears the moment it arrives; tapping the notification does the same.
  useEffect(() => {
    const isOrderPush = (n: Notifications.Notification) => {
      const type = n.request.content.data?.type;
      return type === 'new_order' || type === 'new_order_reminder' || type === 'rider_arrived';
    };
    const received = Notifications.addNotificationReceivedListener((n) => {
      if (isOrderPush(n)) refresh();
    });
    const tapped = Notifications.addNotificationResponseReceivedListener((r) => {
      if (isOrderPush(r.notification)) refresh();
    });
    return () => {
      received.remove();
      tapped.remove();
    };
  }, [refresh]);

  const accept = useCallback(
    async (id: number, unavailableItemIds: number[] = []) => {
      await acceptOrder(id, unavailableItemIds);
      clearOrderNotifications();
      await refresh();
    },
    [refresh]
  );

  const reject = useCallback(
    async (id: number) => {
      await rejectOrder(id);
      clearOrderNotifications();
      await refresh();
    },
    [refresh]
  );

  const acknowledge = useCallback(async (id: number) => {
    setAckedIds((s) => new Set(s).add(id));
    clearOrderNotifications();
    try {
      await acknowledgeOrder(id);
    } catch {
      /* the alarm is already off on this phone; the server's reminders just carry on until accept/reject */
    }
  }, []);

  const markPreparing = useCallback(
    async (id: number) => {
      await startPreparing(id);
      await refresh();
    },
    [refresh]
  );

  const markOrderReady = useCallback(
    async (id: number) => {
      await markReady(id);
      await refresh();
    },
    [refresh]
  );

  // While a new order is waiting unanswered, the phone rings and buzzes on its own, whether or not a push arrived (staging has
  // push off; live also gets the loud push siren while the app is closed). It stops the moment every waiting order is
  // acknowledged, accepted or rejected. New-order pushes are silent while the app is open (push.ts) so the two never overlap.
  const ringing = useMemo(() => orders.some((o) => o.status === 'placed' && !ackedIds.has(o.id)), [orders, ackedIds]);
  useEffect(() => {
    if (!ringing) return;
    Vibration.vibrate([0, 700, 500], true);
    let player: ReturnType<typeof createAudioPlayer> | null = null;
    try {
      setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});
      player = createAudioPlayer(require('../../assets/sounds/new_order.wav'));
      player.loop = true;
      player.volume = 1;
      player.play();
    } catch {
      /* no sound if the audio engine fails; the vibration and the card still show the order */
    }
    return () => {
      Vibration.cancel();
      try {
        player?.pause();
        player?.remove();
      } catch {
        /* already released */
      }
    };
  }, [ringing]);

  const value = useMemo<OrdersContextValue>(() => {
    const newOrders = orders.filter((o) => o.status === 'placed');
    const activeOrders = orders.filter((o) => ['accepted', 'picked_up', 'on_the_way'].includes(o.status));
    const historyOrders = orders.filter((o) => o.status === 'delivered' || o.status === 'cancelled');
    const alarmRinging = newOrders.some((o) => !ackedIds.has(o.id));
    return {
      orders, loading, loadError, newOrders, activeOrders, historyOrders, ackedIds, alarmRinging,
      refresh, accept, reject, acknowledge, markPreparing, markOrderReady,
    };
  }, [orders, loading, loadError, ackedIds, refresh, accept, reject, acknowledge, markPreparing, markOrderReady]);

  return <OrdersContext.Provider value={value}>{children}</OrdersContext.Provider>;
}

export function useOrders(): OrdersContextValue {
  const ctx = useContext(OrdersContext);
  if (!ctx) throw new Error('useOrders must be used within an OrdersProvider');
  return ctx;
}
