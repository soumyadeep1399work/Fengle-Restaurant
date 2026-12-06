import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import { MONTHS_LONG, parseYmd, toYmd, todayYmd } from '../utils/salesDates';

const HEAD = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** A small month calendar for choosing the day a sales report is about. Future days can't be chosen. */
export default function DatePickerSheet({ selected, onPick, onClose }: { selected: string; onPick: (ymd: string) => void; onClose: () => void }) {
  const start = parseYmd(selected);
  const [year, setYear] = useState(start.getFullYear());
  const [month, setMonth] = useState(start.getMonth());
  const today = todayYmd();

  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7; // Monday-first grid
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => toYmd(new Date(year, month, i + 1))),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const atCurrentMonth = year === parseYmd(today).getFullYear() && month === parseYmd(today).getMonth();

  function shift(dir: 1 | -1) {
    const d = new Date(year, month + dir, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  }

  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.header}>
            <Pressable onPress={() => shift(-1)} hitSlop={10} style={styles.arrow}>
              <Text style={styles.arrowText}>‹</Text>
            </Pressable>
            <Text style={styles.month}>
              {MONTHS_LONG[month]} {year}
            </Text>
            <Pressable onPress={() => shift(1)} hitSlop={10} disabled={atCurrentMonth} style={styles.arrow}>
              <Text style={[styles.arrowText, atCurrentMonth && styles.off]}>›</Text>
            </Pressable>
          </View>
          <View style={styles.weekRow}>
            {HEAD.map((h, i) => (
              <Text key={i} style={styles.weekday}>
                {h}
              </Text>
            ))}
          </View>
          {rows.map((row, ri) => (
            <View key={ri} style={styles.weekRow}>
              {row.map((ymd, ci) => {
                if (!ymd) return <View key={ci} style={styles.cell} />;
                const future = ymd > today;
                const on = ymd === selected;
                return (
                  <Pressable key={ci} disabled={future} onPress={() => onPick(ymd)} style={styles.cell}>
                    <View style={[styles.dayDot, on && styles.dayOn]}>
                      <Text style={[styles.dayText, on && styles.dayTextOn, future && styles.off, ymd === today && !on && styles.todayText]}>{parseYmd(ymd).getDate()}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <Pressable onPress={() => onPick(today)} style={styles.todayBtn}>
            <Text style={styles.todayBtnText}>Go to today</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheet: { width: '100%', maxWidth: 360, borderRadius: 18, backgroundColor: colors.surface, padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  arrow: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontFamily: fonts.bodyExtraBold, fontSize: 24, color: colors.primaryMid },
  month: { fontFamily: fonts.bodyExtraBold, fontSize: 15, color: colors.ink },
  weekRow: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: 6, fontFamily: fonts.bodyBold, fontSize: 11.5, color: colors.mutedLight },
  cell: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center' },
  dayDot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: colors.primaryMid },
  dayText: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.ink },
  dayTextOn: { color: colors.surface },
  todayText: { color: colors.primaryMid },
  off: { opacity: 0.3 },
  todayBtn: { alignSelf: 'center', marginTop: 8, paddingVertical: 8, paddingHorizontal: 14 },
  todayBtnText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.primaryMid },
});
