import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { useFonts } from 'expo-font';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import {
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import { OrdersProvider, useOrders } from './src/context/OrdersContext';
import BottomNav, { Tab } from './src/components/BottomNav';
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import OrdersScreen from './src/screens/OrdersScreen';
import SalesScreen from './src/screens/SalesScreen';
import AccountScreen, { AccountScreenKey } from './src/screens/AccountScreen';
import { usePermissions } from './src/context/AuthContext';
import OrderDetailScreen from './src/screens/OrderDetailScreen';
import AgreementScreen from './src/screens/AgreementScreen';
import ItemSheet from './src/components/ItemSheet';
import CategorySheet from './src/components/CategorySheet';
import { MenuSheets, MenuSheetsContext } from './src/context/MenuSheetsContext';
import { colors, fonts } from './src/theme';
import { MenuItem } from './src/types';
import VerificationPendingScreen from './src/screens/VerificationPendingScreen';
import { setVerificationHandler } from './src/api/client';
import { fetchRestaurantProfile } from './src/api/menu';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Shell() {
  const [tab, setTab] = useState<Tab>('home');
  const [openOrderId, setOpenOrderId] = useState<number | null>(null);
  // Which Account screen to open straight away (a Home quick action), and a counter that resets the Account tab to its list.
  const [accountEntry, setAccountEntry] = useState<AccountScreenKey | null>(null);
  const [accountKey, setAccountKey] = useState(0);
  // The item sheet: `{}` adds a new item, `{ item }` edits that one, null is closed.
  const [itemSheet, setItemSheet] = useState<{ item?: MenuItem } | null>(null);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [menuVersion, setMenuVersion] = useState(0);
  const { newOrders, ackedIds, alarmRinging, acknowledge } = useOrders();
  const { can } = usePermissions();
  const hiddenTabs: Tab[] = can('reports') ? [] : ['reports'];
  // If the person's role loses Reports while it is open, go back Home.
  useEffect(() => {
    if (tab === 'reports' && !can('reports')) setTab('home');
  }, [tab, can]);

  const menuSheets = useMemo<MenuSheets>(
    () => ({
      addItem: () => setItemSheet({}),
      editItem: (item) => setItemSheet({ item }),
      addCategory: () => setCategorySheetOpen(true),
      version: menuVersion,
    }),
    [menuVersion]
  );

  function changeTab(next: Tab) {
    // Tapping Account always starts at its list, even when a screen inside it was open.
    if (next === 'account' && tab === 'account') setAccountKey((k) => k + 1);
    setAccountEntry(null);
    setTab(next);
  }

  function openAccount(screen: AccountScreenKey) {
    setAccountEntry(screen);
    setAccountKey((k) => k + 1);
    setTab('account');
  }

  // Tapping the "rider has arrived" notification opens that order, whether the app was open, in the background or closed.
  useEffect(() => {
    const open = (r: Notifications.NotificationResponse | null | undefined) => {
      const data = r?.notification.request.content.data;
      const id = Number(data?.orderId);
      if (data?.type === 'rider_arrived' && Number.isFinite(id) && id > 0) setOpenOrderId(id);
    };
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    // A tap that launched the app: only honour a recent one, or an old tap would reopen that order on every start.
    Notifications.getLastNotificationResponseAsync()
      .then((r) => {
        if (r && Date.now() - r.notification.date < 60000) open(r);
      })
      .catch(() => {});
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (categorySheetOpen) {
        setCategorySheetOpen(false);
        return true;
      }
      if (itemSheet) {
        setItemSheet(null);
        return true;
      }
      if (openOrderId !== null) {
        setOpenOrderId(null);
        return true;
      }
      if (tab !== 'home') {
        setTab('home');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [openOrderId, itemSheet, categorySheetOpen, tab]);

  // Opening a new order to look at it counts as seeing it: the alarm stops (accept/reject still decides it).
  useEffect(() => {
    if (openOrderId !== null && newOrders.some((o) => o.id === openOrderId) && !ackedIds.has(openOrderId)) acknowledge(openOrderId);
  }, [openOrderId, newOrders, ackedIds, acknowledge]);

  if (openOrderId !== null) {
    return (
      <>
        <StatusBar style="dark" />
        <OrderDetailScreen orderId={openOrderId} onClose={() => setOpenOrderId(null)} />
      </>
    );
  }

  return (
    <View style={styles.flex}>
      <StatusBar style="dark" />
      <MenuSheetsContext.Provider value={menuSheets}>
        <SafeAreaView style={styles.flex} edges={['top']}>
          {alarmRinging && tab !== 'home' && newOrders[0] && (
            <Pressable style={styles.alarmBar} onPress={() => setOpenOrderId(newOrders[0].id)}>
              <Text style={styles.alarmBarText}>
                {newOrders.length > 1 ? `${newOrders.length} new orders waiting` : 'New order waiting'} — tap to open
              </Text>
            </Pressable>
          )}
          {tab === 'home' && <HomeScreen onOpenAccount={openAccount} onGoOrders={() => changeTab('orders')} onOpenOrder={setOpenOrderId} />}
          {tab === 'orders' && <OrdersScreen onOpenOrder={setOpenOrderId} />}
          {tab === 'reports' && can('reports') && (
            <>
              <Text style={styles.title}>Reports</Text>
              <SalesScreen />
            </>
          )}
          {tab === 'account' && <AccountScreen key={accountKey} initial={accountEntry} />}
        </SafeAreaView>
      </MenuSheetsContext.Provider>
      <BottomNav tab={tab} onChange={changeTab} ordersAlert={newOrders.length > 0} hidden={hiddenTabs} />
      {categorySheetOpen && (
        <CategorySheet
          onClose={() => setCategorySheetOpen(false)}
          onDone={() => {
            setCategorySheetOpen(false);
            setMenuVersion((v) => v + 1);
          }}
        />
      )}
      {itemSheet && (
        <ItemSheet
          item={itemSheet.item}
          onClose={() => setItemSheet(null)}
          onSaved={() => {
            setItemSheet(null);
            setMenuVersion((v) => v + 1);
          }}
        />
      )}
    </View>
  );
}

type GateStatus = 'checking' | 'required' | 'review' | 'clear';

/**
 * Blocks Orders/Menu/Sales/Profile — and the order polling they depend on —
 * until the owner has accepted the in-app agreement. Remounts fresh on every
 * login (Main only renders this while isLoggedIn), so a different account on
 * the same device always gets its own check.
 */
function AgreementGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<GateStatus>('checking');
  const [deniedReason, setDeniedReason] = useState<string | null>(null);

  const check = useCallback(async () => {
    try {
      const profile = await fetchRestaurantProfile();
      // No profile (older backend, 404) or the field missing entirely -> nothing to gate against.
      setDeniedReason(profile?.verificationStatus === 'denied' ? profile.verificationDeniedReason : null);
      // Selfie sent but not yet approved by an admin -> wait; denied counts as agreementRequired (retake it).
      setStatus(profile?.agreementRequired ? 'required' : profile?.verificationStatus === 'pending' ? 'review' : 'clear');
    } catch {
      // Can't reach the backend to check — fail open rather than locking the owner out over a network blip,
      // except when already sitting on the agreement/review screen: a blip there must not unlock the app.
      setStatus((prev) => (prev === 'required' || prev === 'review' ? prev : 'clear'));
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  // Any request the backend refuses with verification_required (e.g. an admin denies mid-session) re-runs the check.
  useEffect(() => {
    setVerificationHandler(() => {
      check();
    });
    return () => setVerificationHandler(null);
  }, [check]);

  if (status === 'checking') {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (status === 'required') {
    return <AgreementScreen deniedReason={deniedReason} onAccepted={check} />;
  }
  if (status === 'review') {
    return <VerificationPendingScreen onCheck={check} />;
  }
  return <>{children}</>;
}

function Main() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });
  const { isLoading: authLoading, isLoggedIn } = useAuth();
  const ready = (fontsLoaded || fontError) && !authLoading;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  if (!isLoggedIn) {
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        <LoginScreen />
      </View>
    );
  }

  // Orders (and their polling) only exist while signed in; remounting on
  // login/logout gives every session a clean slate.
  return (
    <View style={styles.root}>
      <AgreementGate>
        <OrdersProvider>
          <Shell />
        </OrdersProvider>
      </AgreementGate>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <Main />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, backgroundColor: colors.surface },
  center: { alignItems: 'center', justifyContent: 'center' },
  alarmBar: { marginHorizontal: 16, marginTop: 6, paddingVertical: 10, borderRadius: 12, backgroundColor: '#B23B3B', alignItems: 'center' },
  alarmBarText: { fontFamily: fonts.bodyExtraBold, fontSize: 13, color: '#FFFFFF' },
  title: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 10, fontFamily: fonts.heading, fontSize: 20, letterSpacing: -0.5, color: colors.ink },
});
