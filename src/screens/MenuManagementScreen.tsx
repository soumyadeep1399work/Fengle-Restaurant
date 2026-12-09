import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts } from '../theme';
import AppIcon from '../components/AppIcon';
import SubScreen from '../components/SubScreen';
import { useMenuSheets } from '../context/MenuSheetsContext';
import MenuScreen from './MenuScreen';

type View_ = 'items' | 'categories';

/** Menu Management: the kitchen's dishes (search, add, edit, switch on/off) and its categories. */
export default function MenuManagementScreen({ onBack }: { onBack: () => void }) {
  const sheets = useMenuSheets();
  const [view, setView] = useState<View_>('items');
  const [query, setQuery] = useState('');

  return (
    <SubScreen title="Menu Management" onBack={onBack}>
      <View style={styles.tabs}>
        {(['items', 'categories'] as View_[]).map((v) => {
          const on = v === view;
          return (
            <Pressable key={v} onPress={() => setView(v)} style={[styles.tab, on && styles.tabOn]}>
              <Text style={[styles.tabText, on && styles.tabTextOn]}>{v === 'items' ? 'Menu Items' : 'Categories'}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.toolbar}>
        {view === 'items' ? (
          <View style={styles.search}>
            <AppIcon name="search" size={16} color={colors.mutedLight} />
            <TextInput value={query} onChangeText={setQuery} placeholder="Search menu item..." placeholderTextColor={colors.faint} style={styles.searchInput} returnKeyType="search" />
          </View>
        ) : (
          <View style={styles.flex} />
        )}
        <Pressable onPress={view === 'items' ? sheets.addItem : sheets.addCategory} style={styles.add}>
          <AppIcon name="plus" size={15} color={colors.surfaceCream} strokeWidth={2.6} />
          <Text style={styles.addText}>{view === 'items' ? 'Add Item' : 'Category'}</Text>
        </Pressable>
      </View>
      <MenuScreen query={query} view={view} />
    </SubScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 12 },
  tab: { flex: 1, height: 38, borderRadius: 99, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.borderAlt },
  tabOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.bodyMuted },
  tabTextOn: { color: colors.surfaceCream },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingBottom: 4 },
  search: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.ink, paddingVertical: 0 },
  add: { height: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', gap: 6 },
  addText: { fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.surfaceCream },
});
