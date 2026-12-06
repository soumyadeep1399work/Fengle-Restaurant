import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import SalesReportView from './SalesReportView';
import PayoutsView from './PayoutsView';

type Section = 'sales' | 'payouts';

const SECTIONS: { key: Section; label: string }[] = [
  { key: 'sales', label: 'Sales' },
  { key: 'payouts', label: 'Payouts' },
];

// Sales: daily / weekly / monthly reports and the day-wise breakdown. Payouts: what Fengle owes, has paid and still owes.
export default function SalesScreen() {
  const [section, setSection] = useState<Section>('sales');

  return (
    <View style={styles.flex}>
      <View style={styles.tabs}>
        {SECTIONS.map((x) => (
          <Pressable key={x.key} onPress={() => setSection(x.key)} style={styles.tab}>
            <Text style={[styles.tabText, x.key === section && styles.tabTextOn]}>{x.label}</Text>
            <View style={[styles.underline, x.key === section && styles.underlineOn]} />
          </Pressable>
        ))}
      </View>
      {section === 'sales' ? <SalesReportView /> : <PayoutsView />}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabs: { flexDirection: 'row', paddingHorizontal: 20, marginBottom: 12 },
  tab: { marginRight: 26, alignItems: 'center' },
  tabText: { paddingVertical: 8, fontFamily: fonts.bodyBold, fontSize: 14.5, color: colors.mutedLight },
  tabTextOn: { fontFamily: fonts.bodyExtraBold, color: colors.ink },
  underline: { height: 3, width: '100%', borderRadius: 2, backgroundColor: 'transparent' },
  underlineOn: { backgroundColor: colors.primaryMid },
});
