import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Image, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import Button from '../components/Button';
import { attachmentSource, fetchTicket, sendMessage } from '../api/support';
import { SupportAttachment, SupportMessage, SupportTicket } from '../types';
import { errorMessage } from '../utils/actions';
import { pickAttachments } from '../utils/photo';
import { categoryLabel, MAX_ATTACHMENTS, stamp, statusColors, statusLabel } from '../utils/support';

interface Props {
  ticketId: number;
  onBack: () => void;
}

/** One complaint: its status, the conversation with Fengle (screenshots included), and a box to reply. */
export default function SupportTicketScreen({ ticketId, onBack }: Props) {
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [reply, setReply] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [viewing, setViewing] = useState<SupportAttachment | null>(null);
  const scroller = useRef<ScrollView>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetchTicket(ticketId);
      setTicket(r.ticket);
      setMessages(r.messages);
      setState('ready');
    } catch {
      setState((s) => (s === 'ready' ? s : 'error'));
    }
  }, [ticketId]);

  useEffect(() => {
    load();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') load(); // a reply may have arrived while the app was in the background
    });
    return () => sub.remove();
  }, [load]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function addPhotos() {
    try {
      const picked = await pickAttachments(MAX_ATTACHMENTS - photos.length);
      if (picked.length) setPhotos((p) => [...p, ...picked].slice(0, MAX_ATTACHMENTS));
    } catch (e) {
      Alert.alert('Couldn’t add the picture', errorMessage(e));
    }
  }

  async function send() {
    const text = reply.trim();
    if (!text) return;
    setSending(true);
    try {
      await sendMessage(ticketId, text, photos);
      setReply('');
      setPhotos([]);
      await load();
      setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 150);
    } catch (e) {
      Alert.alert('Couldn’t send', errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  const chip = ticket ? statusColors(ticket.status) : null;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.top}>
        <Pressable onPress={onBack} hitSlop={10} style={styles.back}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        {ticket && (
          <>
            <View style={styles.refRow}>
              <Text style={styles.ref}>{ticket.reference}</Text>
              {chip && (
                <View style={[styles.chip, { backgroundColor: chip.bg }]}>
                  <Text style={[styles.chipText, { color: chip.fg }]}>{statusLabel(ticket.status)}</Text>
                </View>
              )}
            </View>
            <Text style={styles.meta}>
              {categoryLabel(ticket.category)}
              {ticket.orderId ? ` · Order #${ticket.orderId}` : ''} · {stamp(ticket.createdAt)}
            </Text>
          </>
        )}
      </View>

      {state === 'loading' && <ActivityIndicator style={styles.state} color={colors.primary} />}
      {state === 'error' && (
        <View style={styles.state}>
          <Text style={styles.stateText}>Couldn’t load this complaint. Check your connection and try again.</Text>
          <Button label="Try again" height={42} onPress={load} style={styles.retry} />
        </View>
      )}

      {state === 'ready' && (
        <>
          <ScrollView
            ref={scroller}
            style={styles.flex}
            contentContainerStyle={styles.thread}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
          >
            {messages.map((m) => {
              const mine = m.author === 'partner';
              return (
                <View key={m.id} style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleFengle]}>
                  <Text style={[styles.who, mine ? styles.whoMine : styles.whoFengle]}>{mine ? 'You' : 'Fengle'}</Text>
                  {!!m.body && <Text style={styles.body}>{m.body}</Text>}
                  {m.attachments.length > 0 && (
                    <View style={styles.thumbs}>
                      {m.attachments.map((a) =>
                        a.contentType.startsWith('image/') ? (
                          <Pressable key={a.id} onPress={() => setViewing(a)}>
                            <Image source={attachmentSource(ticketId, a.id)} style={styles.thumb} />
                          </Pressable>
                        ) : (
                          <Text key={a.id} style={styles.file}>
                            📎 {a.name}
                          </Text>
                        )
                      )}
                    </View>
                  )}
                  <Text style={styles.time}>{stamp(m.createdAt)}</Text>
                </View>
              );
            })}
            {ticket?.status === 'resolved' && (
              <Text style={styles.resolvedNote}>This complaint is resolved. Send a message below if you still need help; it will reopen.</Text>
            )}
          </ScrollView>

          <View style={styles.composer}>
            {photos.length > 0 && (
              <View style={styles.photoRow}>
                {photos.map((uri) => (
                  <View key={uri} style={styles.photoWrap}>
                    <Image source={{ uri }} style={styles.photo} />
                    <Pressable onPress={() => setPhotos((p) => p.filter((x) => x !== uri))} style={styles.remove} hitSlop={6}>
                      <Text style={styles.removeText}>×</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
            <View style={styles.inputRow}>
              <Pressable onPress={addPhotos} disabled={photos.length >= MAX_ATTACHMENTS || sending} style={styles.attachBtn} accessibilityLabel="Add screenshot">
                <Text style={[styles.attachText, photos.length >= MAX_ATTACHMENTS && { opacity: 0.35 }]}>＋</Text>
              </Pressable>
              <TextInput
                value={reply}
                onChangeText={setReply}
                placeholder="Write a message to Fengle"
                placeholderTextColor={colors.faint}
                multiline
                maxLength={1000}
                style={styles.input}
              />
              <Button label="Send" height={44} radius={12} loading={sending} disabled={!reply.trim()} onPress={send} style={styles.sendBtn} />
            </View>
          </View>
        </>
      )}

      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <Pressable style={styles.modal} onPress={() => setViewing(null)}>
          {viewing && <Image source={attachmentSource(ticketId, viewing.id)} style={styles.full} resizeMode="contain" />}
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { paddingHorizontal: 20, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  back: { alignSelf: 'flex-start', paddingVertical: 4, marginBottom: 6 },
  backText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.primaryMid },
  refRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ref: { fontFamily: fonts.heading, fontSize: 20, letterSpacing: -0.4, color: colors.ink },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  chipText: { fontFamily: fonts.bodyExtraBold, fontSize: 11.5 },
  meta: { marginTop: 4, fontFamily: fonts.body, fontSize: 12, color: colors.mutedLight },
  state: { padding: 28, alignItems: 'center' },
  stateText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.bodyMuted, textAlign: 'center' },
  retry: { marginTop: 12, paddingHorizontal: 24 },
  thread: { padding: 16, paddingBottom: 24, gap: 12 },
  bubble: { maxWidth: '88%', borderRadius: 14, padding: 12 },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: colors.primaryTint },
  bubbleFengle: { alignSelf: 'flex-start', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.borderAlt },
  who: { fontFamily: fonts.bodyExtraBold, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase' },
  whoMine: { color: colors.primaryMid },
  whoFengle: { color: colors.goldChipText },
  body: { marginTop: 4, fontFamily: fonts.body, fontSize: 13.5, lineHeight: 20, color: colors.ink },
  thumbs: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: 96, height: 96, borderRadius: 10, backgroundColor: colors.surfaceAlt },
  file: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.bodyMuted },
  time: { marginTop: 6, fontFamily: fonts.body, fontSize: 11, color: colors.mutedLight },
  resolvedNote: { textAlign: 'center', fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.mutedLight, paddingHorizontal: 12 },
  composer: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 14, borderTopWidth: 1, borderTopColor: colors.borderLight, backgroundColor: colors.surface },
  photoRow: { flexDirection: 'row', gap: 10, paddingBottom: 8 },
  photoWrap: { width: 56, height: 56 },
  photo: { width: 56, height: 56, borderRadius: 10 },
  remove: { position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: status.alert, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: '#FFFFFF', fontFamily: fonts.bodyExtraBold, fontSize: 13, lineHeight: 16 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  attachBtn: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  attachText: { fontFamily: fonts.bodyExtraBold, fontSize: 22, color: colors.primaryMid },
  input: { flex: 1, maxHeight: 110, minHeight: 44, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 10, fontFamily: fonts.body, fontSize: 14, color: colors.ink },
  sendBtn: { paddingHorizontal: 18 },
  modal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
  full: { width: '100%', height: '100%' },
});
