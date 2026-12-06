import React, { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import { DownloadRequest, requestDownload } from '../api/sales';
import { DownloadFormat } from '../types';
import { errorMessage } from '../utils/actions';

/**
 * "Download as PDF / Excel". Asks the server for a short-lived signed link and opens it in the phone's browser, which
 * downloads or shows the file; nothing is stored by the app. Pass what the file is about; the format is added here.
 */
export default function DownloadButtons({ request, compact }: { request: Omit<DownloadRequest, 'format'>; compact?: boolean }) {
  const [busy, setBusy] = useState<DownloadFormat | null>(null);

  async function go(format: DownloadFormat) {
    if (busy) return;
    setBusy(format);
    try {
      const { url } = await requestDownload({ ...request, format });
      await Linking.openURL(url);
    } catch (e) {
      Alert.alert('Couldn’t download', errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const label = (format: DownloadFormat) => (busy === format ? 'Preparing…' : format === 'pdf' ? 'PDF' : 'Excel');

  return (
    <View style={[styles.row, compact && styles.rowCompact]}>
      {(['pdf', 'csv'] as DownloadFormat[]).map((f) => (
        <Pressable key={f} onPress={() => go(f)} disabled={!!busy} style={[styles.btn, compact && styles.btnCompact, !!busy && busy !== f && styles.dim]}>
          <Text style={[styles.text, compact && styles.textCompact]}>
            {compact ? '' : '⬇ '}
            {label(f)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  rowCompact: { gap: 8 },
  btn: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1.5, borderColor: colors.primaryMid, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  btnCompact: { flex: 0, height: 32, paddingHorizontal: 14, borderRadius: 9 },
  dim: { opacity: 0.4 },
  text: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.primaryMid },
  textCompact: { fontSize: 12 },
});
