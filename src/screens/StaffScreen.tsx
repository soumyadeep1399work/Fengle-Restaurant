import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import AppIcon from '../components/AppIcon';
import Button from '../components/Button';
import SubScreen from '../components/SubScreen';
import { addStaff, fetchStaff, removeStaff, updateStaff } from '../api/staff';
import { StaffMember, StaffRole } from '../types';
import { showError } from '../utils/actions';
import { readPhoneInput } from '../utils/phone';
import { formatDay, formatClock } from '../utils/time';
import { usePullRefresh } from '../utils/usePullRefresh';

type StaffRoleChoice = Exclude<StaffRole, 'owner'>;

const ROLES: { key: StaffRoleChoice; label: string; desc: string }[] = [
  { key: 'manager', label: 'Manager', desc: 'Orders, menu, availability, reports, payouts, ratings and support' },
  { key: 'kitchen', label: 'Kitchen staff', desc: 'Orders, menu and availability' },
  { key: 'orders', label: 'Order handler', desc: 'Orders only: accept, reject and mark ready' },
];

function lastSeen(s: StaffMember): string {
  if (!s.lastLoginAt) return 'Hasn’t signed in yet';
  return `Last seen ${formatDay(s.lastLoginAt)}, ${formatClock(s.lastLoginAt) ?? ''}`.trim();
}

/** Staff Management (owner only): who can sign in to this kitchen with their own phone, and what each person may do. */
export default function StaffScreen({ onBack }: { onBack: () => void }) {
  const [staff, setStaff] = useState<StaffMember[] | null>(null);
  const [limit, setLimit] = useState(10);
  const [error, setError] = useState('');
  // `{}` = adding someone, `{ member }` = editing them, null = the list.
  const [form, setForm] = useState<{ member?: StaffMember } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetchStaff();
      setStaff(r.staff);
      setLimit(r.limit);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t load your staff.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pullRefresh = usePullRefresh(load);
  const closeForm = useCallback(() => setForm(null), []);

  async function setActive(m: StaffMember, active: boolean) {
    if (m.id == null) return;
    setBusyId(m.id);
    try {
      const updated = await updateStaff(m.id, { active });
      setStaff((list) => (list ? list.map((x) => (x.id === m.id ? updated : x)) : list));
    } catch (e) {
      showError(e);
    } finally {
      setBusyId(null);
    }
  }

  if (form) {
    return (
      <StaffForm
        member={form.member}
        onBack={closeForm}
        onSaved={() => {
          setForm(null);
          load();
        }}
      />
    );
  }

  const count = staff ? staff.filter((s) => !s.isOwner).length : 0;
  const full = count >= limit;

  return (
    <SubScreen title="Staff Management" onBack={onBack}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
        <Text style={styles.intro}>Add the people who work in your kitchen. Each signs in with their own phone number and sees only what their role allows.</Text>

        {!staff && !error && <ActivityIndicator style={styles.loader} color={colors.primary} />}
        {!!error && <Text style={styles.error}>{error}</Text>}

        {staff?.map((m) => (
          <Pressable key={m.id ?? 'owner'} disabled={m.isOwner} onPress={() => setForm({ member: m })} style={[styles.row, !m.active && styles.rowOff]}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{(m.name || '?').charAt(0).toUpperCase()}</Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.name} numberOfLines={1}>
                {m.name}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {m.isOwner ? 'Owner · full access' : `${m.roleLabel || m.role} · +91 ${m.phone}`}
              </Text>
              {!m.isOwner && <Text style={styles.meta}>{m.active ? lastSeen(m) : 'Switched off — can’t sign in'}</Text>}
            </View>
            {!m.isOwner && (
              <Switch
                value={m.active}
                onValueChange={(v) => setActive(m, v)}
                disabled={busyId === m.id}
                trackColor={{ false: status.trackOff, true: colors.veg }}
                thumbColor="#FFFFFF"
                accessibilityLabel={`Allow ${m.name} to sign in`}
              />
            )}
          </Pressable>
        ))}

        {staff && (
          <>
            <Button label={full ? `Staff limit reached (${limit})` : 'Add staff member'} onPress={() => setForm({})} disabled={full} style={styles.add} />
            <Text style={styles.note}>
              Switching someone off signs them out at once. Removing them frees their phone number. New-order alerts ring on every staff member’s phone too.
            </Text>
          </>
        )}
      </ScrollView>
    </SubScreen>
  );
}

function StaffForm({ member, onBack, onSaved }: { member?: StaffMember; onBack: () => void; onSaved: () => void }) {
  const editing = !!member;
  const [name, setName] = useState(member?.name ?? '');
  const [phone, setPhone] = useState(member?.phone ?? '');
  const [role, setRole] = useState<StaffRoleChoice>((member?.role as StaffRoleChoice) ?? 'orders');
  const [busy, setBusy] = useState(false);

  const valid = name.trim().length >= 2 && (editing || /^\d{10}$/.test(phone));

  async function save() {
    setBusy(true);
    try {
      if (member && member.id != null) await updateStaff(member.id, { name: name.trim(), role });
      else await addStaff({ name: name.trim(), phone, role });
      onSaved();
    } catch (e) {
      showError(e);
      setBusy(false);
    }
  }

  function remove() {
    if (!member || member.id == null) return;
    const id = member.id;
    Alert.alert(`Remove ${member.name}?`, 'They will be signed out right away and can’t sign in again unless you add them back.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await removeStaff(id);
            onSaved();
          } catch (e) {
            showError(e);
            setBusy(false);
          }
        },
      },
    ]);
  }

  return (
    <SubScreen title={editing ? 'Edit staff member' : 'Add staff member'} onBack={onBack}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Name</Text>
        <TextInput value={name} onChangeText={setName} placeholder="Full name" placeholderTextColor={colors.faint} maxLength={80} style={styles.input} />

        <Text style={styles.label}>Phone number</Text>
        <TextInput
          value={phone}
          onChangeText={(t) => setPhone((p) => readPhoneInput(t, p))}
          placeholder="10-digit mobile number"
          placeholderTextColor={colors.faint}
          keyboardType="number-pad"
          editable={!editing}
          style={[styles.input, editing && styles.inputLocked]}
        />
        {editing ? (
          <Text style={styles.note}>A phone number can’t be changed. To use a different number, remove this person and add them again.</Text>
        ) : (
          <Text style={styles.note}>They sign in with this number and the SMS code, just like you.</Text>
        )}

        <Text style={styles.label}>Role</Text>
        {ROLES.map((r) => {
          const on = r.key === role;
          return (
            <Pressable key={r.key} onPress={() => setRole(r.key)} style={[styles.role, on && styles.roleOn]}>
              <View style={[styles.radio, on && styles.radioOn]}>{on && <AppIcon name="check" size={12} color="#FFFFFF" strokeWidth={3} />}</View>
              <View style={styles.flex}>
                <Text style={styles.roleLabel}>{r.label}</Text>
                <Text style={styles.roleDesc}>{r.desc}</Text>
              </View>
            </Pressable>
          );
        })}
        <Text style={styles.note}>Bank details, staff and documents stay with you, the owner, whatever the role.</Text>

        <Button label={editing ? 'Save changes' : 'Add staff member'} onPress={save} disabled={!valid} loading={busy} style={styles.add} />
        {editing && <Button label="Remove from staff" onPress={remove} variant="outline" color={status.alert} disabled={busy} style={styles.removeBtn} />}
      </ScrollView>
    </SubScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 110 },
  intro: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.bodyMuted, marginBottom: 12 },
  loader: { marginTop: 30 },
  error: { fontFamily: fonts.bodyBold, fontSize: 13, color: status.alert, marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginBottom: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  rowOff: { opacity: 0.65 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.bodyExtraBold, fontSize: 16, color: colors.primaryMid },
  name: { fontFamily: fonts.bodyExtraBold, fontSize: 14.5, color: colors.ink },
  meta: { marginTop: 1, fontFamily: fonts.body, fontSize: 12, color: colors.mutedLight },
  add: { marginTop: 8 },
  removeBtn: { marginTop: 10 },
  note: { marginTop: 10, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
  label: { marginTop: 14, marginBottom: 6, fontFamily: fonts.bodyBold, fontSize: 13, color: colors.ink },
  input: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  inputLocked: { backgroundColor: colors.borderLight, color: colors.bodyMuted },
  role: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginBottom: 8, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  roleOn: { borderColor: colors.primaryMid, backgroundColor: colors.primaryTint },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.faint, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.primaryMid, backgroundColor: colors.primaryMid },
  roleLabel: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: colors.ink },
  roleDesc: { marginTop: 1, fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.bodyMuted },
});
