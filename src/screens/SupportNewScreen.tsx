import React, { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import Button from '../components/Button';
import { createTicket } from '../api/support';
import { SupportCategory, SupportTicket } from '../types';
import { errorMessage } from '../utils/actions';
import { pickAttachments } from '../utils/photo';
import { MAX_ATTACHMENTS, SUPPORT_CATEGORIES } from '../utils/support';

interface Props {
  onBack: () => void;
  onCreated: (ticket: SupportTicket) => void;
}

/** Raise a complaint: what it is about, an optional order number, the details, and up to three screenshots. */
export default function SupportNewScreen({ onBack, onCreated }: Props) {
  const [category, setCategory] = useState<SupportCategory | null>(null);
  const [orderText, setOrderText] = useState('');
  const [message, setMessage] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function addPhotos() {
    try {
      const picked = await pickAttachments(MAX_ATTACHMENTS - photos.length);
      if (picked.length) setPhotos((p) => [...p, ...picked].slice(0, MAX_ATTACHMENTS));
    } catch (e) {
      Alert.alert('Couldn’t add the picture', errorMessage(e));
    }
  }

  async function submit() {
    const text = message.trim();
    if (!category) return setError('Choose what your complaint is about.');
    if (text.length < 10) return setError('Please describe the problem in at least 10 characters.');
    if (text.length > 1000) return setError('Please keep it under 1000 characters.');
    const orderNumber = orderText.replace(/\D/g, '');
    setBusy(true);
    setError('');
    try {
      const ticket = await createTicket({ category, orderId: orderNumber ? Number(orderNumber) : null, message: text, attachmentUris: photos });
      onCreated(ticket);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={onBack} hitSlop={10} style={styles.back}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.title}>Raise a complaint</Text>
        <Text style={styles.subtitle}>Tell us what went wrong. You’ll get a complaint number and Fengle’s reply will appear here.</Text>

        <Text style={styles.label}>What is it about?</Text>
        <View style={styles.chips}>
          {SUPPORT_CATEGORIES.map((c) => {
            const on = c.key === category;
            return (
              <Pressable key={c.key} onPress={() => setCategory(c.key)} style={[styles.chip, on && styles.chipOn]}>
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{c.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Order number (optional)</Text>
        <TextInput
          value={orderText}
          onChangeText={(t) => setOrderText(t.replace(/\D/g, '').slice(0, 9))}
          placeholder="e.g. 25"
          placeholderTextColor={colors.faint}
          keyboardType="number-pad"
          style={styles.input}
        />

        <Text style={styles.label}>Describe the problem</Text>
        <TextInput
          value={message}
          onChangeText={setMessage}
          placeholder="What happened, and when?"
          placeholderTextColor={colors.faint}
          multiline
          maxLength={1000}
          textAlignVertical="top"
          style={[styles.input, styles.textarea]}
        />
        <Text style={styles.count}>{message.trim().length}/1000</Text>

        <Text style={styles.label}>Screenshots (optional)</Text>
        <View style={styles.photoRow}>
          {photos.map((uri) => (
            <View key={uri} style={styles.photoWrap}>
              <Image source={{ uri }} style={styles.photo} />
              <Pressable onPress={() => setPhotos((p) => p.filter((x) => x !== uri))} style={styles.remove} hitSlop={6} accessibilityLabel="Remove picture">
                <Text style={styles.removeText}>×</Text>
              </Pressable>
            </View>
          ))}
          {photos.length < MAX_ATTACHMENTS && (
            <Pressable onPress={addPhotos} style={styles.add}>
              <Text style={styles.addPlus}>+</Text>
              <Text style={styles.addText}>Add</Text>
            </Pressable>
          )}
        </View>

        {!!error && <Text style={styles.error}>{error}</Text>}
        <Button label="Submit complaint" height={52} loading={busy} onPress={submit} style={styles.submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 120 },
  back: { alignSelf: 'flex-start', paddingVertical: 4, marginBottom: 6 },
  backText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.primaryMid },
  title: { fontFamily: fonts.heading, fontSize: 22, letterSpacing: -0.5, color: colors.ink },
  subtitle: { marginTop: 8, fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.bodyMuted },
  label: { marginTop: 22, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight },
  chips: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 99, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  chipOn: { borderColor: colors.primaryMid, backgroundColor: colors.primaryTint },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.bodyMuted },
  chipTextOn: { color: colors.primaryMid },
  input: { marginTop: 6, height: 50, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 14, fontFamily: fonts.bodyBold, fontSize: 14.5, color: colors.ink },
  textarea: { height: 130, paddingTop: 12, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  count: { marginTop: 4, textAlign: 'right', fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight },
  photoRow: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photoWrap: { width: 84, height: 84 },
  photo: { width: 84, height: 84, borderRadius: 12, backgroundColor: colors.surfaceAlt },
  remove: { position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: status.alert, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: '#FFFFFF', fontFamily: fonts.bodyExtraBold, fontSize: 14, lineHeight: 17 },
  add: { width: 84, height: 84, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt },
  addPlus: { fontFamily: fonts.bodyExtraBold, fontSize: 22, color: colors.primaryMid, lineHeight: 24 },
  addText: { fontFamily: fonts.bodyBold, fontSize: 11.5, color: colors.primaryMid },
  error: { marginTop: 16, fontFamily: fonts.bodyBold, fontSize: 12.5, lineHeight: 18, color: status.alert },
  submit: { marginTop: 22 },
});
