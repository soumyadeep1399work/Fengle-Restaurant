import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import SubScreen from '../components/SubScreen';
import { fetchRestaurantProfile } from '../api/menu';
import { useAuth } from '../context/AuthContext';
import { RestaurantProfile } from '../types';
import { hoursText } from '../utils/useOnlineStatus';
import { usePullRefresh } from '../utils/usePullRefresh';

function Info({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.info}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

/** What Fengle has on file for the kitchen. Read-only: changes go through Fengle support. */
export default function RestaurantProfileScreen({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<RestaurantProfile | null>(null);

  const load = useCallback(async () => {
    try {
      setProfile(await fetchRestaurantProfile());
    } catch {
      /* the session's own details are shown instead */
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pullRefresh = usePullRefresh(load);
  const name = profile?.name ?? user?.name ?? '—';
  const hours = hoursText(profile);
  const verified = profile?.verificationStatus === 'approved';

  return (
    <SubScreen title="Restaurant Profile" onBack={onBack}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
        <View style={styles.hero}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.name}>{name}</Text>
          {verified && (
            <View style={styles.verified}>
              <Text style={styles.verifiedText}>Verified partner</Text>
            </View>
          )}
        </View>
        <View style={styles.card}>
          {profile && <Info label="Restaurant ID" value={String(profile.id)} />}
          <Info label="Address" value={profile?.address || '—'} />
          <Info label="Phone" value={user?.phone ? `+91 ${user.phone}` : '—'} />
          <Info label="Serves" value={profile && profile.categories.length ? profile.categories.map((c) => c.name).join(', ') : '—'} />
          <Info label="Service hours" value={hours ?? 'Open all day'} />
        </View>
        <Text style={styles.note}>To change your name, address or categories, contact Fengle Partner Support from the Account tab.</Text>
      </ScrollView>
    </SubScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 110 },
  hero: { alignItems: 'center', paddingVertical: 14, gap: 8 },
  avatar: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.bodyExtraBold, fontSize: 26, color: colors.primaryMid },
  name: { fontFamily: fonts.heading, fontSize: 20, letterSpacing: -0.5, color: colors.ink, textAlign: 'center' },
  verified: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 99, backgroundColor: '#E8F3EC' },
  verifiedText: { fontFamily: fonts.bodyExtraBold, fontSize: 11.5, color: '#2F7D4F' },
  card: { marginTop: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface, paddingHorizontal: 16 },
  info: { paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  infoLabel: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: colors.mutedLight },
  infoValue: { marginTop: 4, fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 20, color: colors.ink },
  note: { marginTop: 14, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
});
