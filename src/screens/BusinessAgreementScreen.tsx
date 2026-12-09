import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import SubScreen from '../components/SubScreen';
import { AGREEMENT_TERMS, AGREEMENT_TITLE } from './AgreementScreen';

/** The Fengle Restaurant Partnership Agreement, to read again any time. (Accepting it happens once, at first sign-in.) */
export default function BusinessAgreementScreen({ onBack }: { onBack: () => void }) {
  return (
    <SubScreen title="Business Agreement" onBack={onBack}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        <Text style={styles.title}>{AGREEMENT_TITLE}</Text>
        <Text style={styles.sub}>You accepted this agreement when you first signed in.</Text>
        {AGREEMENT_TERMS.map((t, i) => (
          <View key={i} style={styles.term}>
            <Text style={styles.num}>{i + 1}.</Text>
            <Text style={styles.termText}>{t}</Text>
          </View>
        ))}
      </ScrollView>
    </SubScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 110 },
  title: { fontFamily: fonts.heading, fontSize: 17, lineHeight: 23, letterSpacing: -0.3, color: colors.ink },
  sub: { marginTop: 6, marginBottom: 8, fontFamily: fonts.body, fontSize: 12.5, color: colors.mutedLight },
  term: { flexDirection: 'row', gap: 10, paddingVertical: 8 },
  num: { width: 22, fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.primaryMid },
  termText: { flex: 1, fontFamily: fonts.body, fontSize: 13, lineHeight: 20, color: colors.body },
});
