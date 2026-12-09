import React, { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import AppIcon from './AppIcon';

/** A pushed screen: back arrow + title on top, the phone's back button goes back too. */
export default function SubScreen({ title, onBack, right, children }: { title: string; onBack: () => void; right?: React.ReactNode; children: React.ReactNode }) {
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  return (
    <View style={styles.flex}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={10} style={styles.back} accessibilityLabel="Back">
          <AppIcon name="back" size={18} color={colors.ink} strokeWidth={2.4} />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {right}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12 },
  back: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(37,28,33,0.06)', alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: fonts.heading, fontSize: 20, letterSpacing: -0.5, color: colors.ink },
});
