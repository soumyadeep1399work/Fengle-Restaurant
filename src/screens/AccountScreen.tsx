import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import AppIcon, { IconName } from '../components/AppIcon';
import DocumentsBanner from '../components/DocumentsBanner';
import SubScreen from '../components/SubScreen';
import { fetchRestaurantProfile } from '../api/menu';
import { fetchRatings } from '../api/ratings';
import { useAuth, usePermissions } from '../context/AuthContext';
import { Permission, RestaurantProfile } from '../types';
import { maskedNumber } from '../utils/bank';
import { usePullRefresh } from '../utils/usePullRefresh';
import AvailabilityScreen from './AvailabilityScreen';
import BankDetailsScreen from './BankDetailsScreen';
import BusinessAgreementScreen from './BusinessAgreementScreen';
import MenuManagementScreen from './MenuManagementScreen';
import PayoutsView from './PayoutsView';
import RatingsScreen from './RatingsScreen';
import RestaurantProfileScreen from './RestaurantProfileScreen';
import SettingsScreen from './SettingsScreen';
import StaffScreen from './StaffScreen';
import SupportScreen from './SupportScreen';

export type AccountScreenKey = 'profile' | 'availability' | 'menu' | 'payouts' | 'bank' | 'ratings' | 'support' | 'agreement' | 'settings' | 'staff';

interface RowDef {
  key: AccountScreenKey;
  icon: IconName;
  label: string;
  hint?: string;
  hintColor?: string;
  pill?: { text: string; good: boolean };
  star?: string;
}

/** The Account tab: the kitchen's details and everything that is set up or looked up rarely. `initial` opens one screen straight away. */
export default function AccountScreen({ initial }: { initial?: AccountScreenKey | null }) {
  const { user, logout } = useAuth();
  const { can, isOwner } = usePermissions();
  const [profile, setProfile] = useState<RestaurantProfile | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [screen, setScreen] = useState<AccountScreenKey | null>(initial ?? null);
  const close = useCallback(() => setScreen(null), []);

  const load = useCallback(async () => {
    try {
      setProfile(await fetchRestaurantProfile());
    } catch {
      // the session's name is a good enough fallback
    }
    try {
      setRating((await fetchRatings(1)).summary.average);
    } catch {
      /* the star rating just stays off the row */
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pullRefresh = usePullRefresh(load);

  if (screen === 'profile') return <RestaurantProfileScreen onBack={close} />;
  if (screen === 'availability') return <AvailabilityScreen onBack={close} />;
  if (screen === 'menu') return <MenuManagementScreen onBack={close} />;
  if (screen === 'payouts') {
    return (
      <SubScreen title="Payout & Settlements" onBack={close}>
        <PayoutsView />
      </SubScreen>
    );
  }
  if (screen === 'bank') return <BankDetailsScreen saved={profile?.bankAccount ?? null} onSaved={setProfile} onBack={close} />;
  if (screen === 'ratings') return <RatingsScreen onBack={close} />;
  if (screen === 'support') return <SupportScreen onExit={close} />;
  if (screen === 'agreement') return <BusinessAgreementScreen onBack={close} />;
  if (screen === 'settings') return <SettingsScreen onBack={close} />;
  if (screen === 'staff') return <StaffScreen onBack={close} />;

  const bank = profile?.bankAccount ?? null;
  const name = profile?.name ?? user?.name ?? 'Your kitchen';
  const sub = !isOwner
    ? `${user?.name ? `${user.name} · ` : ''}${profile?.roleLabel ?? 'Staff'}`
    : profile
      ? `Restaurant ID: ${profile.id}`
      : user?.phone
        ? `+91 ${user.phone}`
        : '';

  const allRows: (RowDef & { perm?: Permission })[] = [
    { key: 'profile', icon: 'store', label: 'Restaurant Profile' },
    {
      key: 'availability',
      perm: 'availability',
      icon: 'calendar',
      label: 'Restaurant Availability',
      pill: profile?.online == null ? undefined : { text: profile.online ? 'Online' : 'Offline', good: profile.online },
    },
    { key: 'menu', perm: 'menu', icon: 'menu', label: 'Menu Management' },
    { key: 'staff', perm: 'staff', icon: 'staff', label: 'Staff Management' },
    { key: 'payouts', perm: 'payouts', icon: 'wallet', label: 'Payout & Settlements' },
    {
      key: 'bank',
      perm: 'bank',
      icon: 'bank',
      label: 'Bank Account',
      hint: bank ? maskedNumber(bank.accountNumberLast4) : 'Add to get paid',
      hintColor: bank ? undefined : colors.gold,
    },
    { key: 'ratings', perm: 'ratings', icon: 'star', label: 'Ratings & Reviews', star: rating != null ? rating.toFixed(1) : undefined },
    { key: 'support', perm: 'support', icon: 'support', label: 'Fengle Partner Support' },
    { key: 'agreement', perm: 'agreement', icon: 'doc', label: 'Business Agreement' },
    { key: 'settings', icon: 'sliders', label: 'Settings' },
  ];
  // Only what this person's role may open; the server refuses the rest anyway.
  const rows = allRows.filter((r) => !r.perm || can(r.perm));

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
      <Text style={styles.title}>Account</Text>
      <DocumentsBanner />
      <Pressable onPress={() => setScreen('profile')} style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.flex}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          {!!sub && <Text style={styles.sub}>{sub}</Text>}
        </View>
        <AppIcon name="chevronRight" size={18} color={colors.faint} />
      </Pressable>

      <View style={styles.list}>
        {rows.map((r, i) => (
          <Pressable key={r.key} onPress={() => setScreen(r.key)} style={[styles.row, i === rows.length - 1 && styles.rowLast]}>
            <View style={styles.rowIcon}>
              <AppIcon name={r.icon} size={18} color={colors.primaryMid} />
            </View>
            <Text style={styles.rowLabel}>{r.label}</Text>
            {!!r.pill && (
              <View style={[styles.pill, { backgroundColor: r.pill.good ? status.doneBg : status.newBg }]}>
                <Text style={[styles.pillText, { color: r.pill.good ? status.doneText : status.newText }]}>{r.pill.text}</Text>
              </View>
            )}
            {!!r.star && (
              <View style={styles.starPill}>
                <Text style={styles.starText}>★ {r.star}</Text>
              </View>
            )}
            {!!r.hint && <Text style={[styles.hint, r.hintColor ? { color: r.hintColor } : null]}>{r.hint}</Text>}
            <AppIcon name="chevronRight" size={16} color={colors.faint} />
          </Pressable>
        ))}
      </View>

      <Pressable
        onPress={() =>
          Alert.alert('Log out?', 'You will stop receiving new orders on this device.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Log out', style: 'destructive', onPress: () => logout() },
          ])
        }
        style={styles.logout}
      >
        <AppIcon name="logout" size={18} color={status.alert} />
        <Text style={styles.logoutText}>Log out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 110 },
  title: { paddingTop: 16, paddingBottom: 12, fontFamily: fonts.heading, fontSize: 22, letterSpacing: -0.6, color: colors.ink },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  avatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.bodyExtraBold, fontSize: 19, color: colors.primaryMid },
  name: { fontFamily: fonts.heading, fontSize: 17, letterSpacing: -0.4, color: colors.ink },
  sub: { marginTop: 2, fontFamily: fonts.body, fontSize: 12, color: colors.mutedLight },
  list: { marginTop: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  rowLast: { borderBottomWidth: 0 },
  rowIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink },
  hint: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.mutedLight },
  pill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 99 },
  pillText: { fontFamily: fonts.bodyExtraBold, fontSize: 11 },
  starPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 99, backgroundColor: colors.goldChipBg },
  starText: { fontFamily: fonts.bodyExtraBold, fontSize: 11.5, color: colors.goldChipText },
  logout: { marginTop: 16, height: 48, borderRadius: 14, borderWidth: 1.5, borderColor: '#E3A9A9', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  logoutText: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: status.alert },
});
