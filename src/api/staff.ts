import { apiFetch } from './client';
import { Permission, StaffMember, StaffRole } from '../types';

function mapStaff(s: any): StaffMember {
  return {
    id: s.id == null ? null : Number(s.id),
    name: String(s.name ?? ''),
    phone: String(s.phone ?? ''),
    role: (s.role ?? 'orders') as StaffRole,
    roleLabel: String(s.role_label ?? ''),
    isOwner: Boolean(s.is_owner),
    active: s.active !== false,
    permissions: Array.isArray(s.permissions) ? (s.permissions.map(String) as Permission[]) : [],
    lastLoginAt: s.last_login_at ?? null,
    createdAt: s.created_at ?? null,
  };
}

/** GET /restaurants/me/staff — the owner's own row first, then the staff. Owner only. */
export async function fetchStaff(): Promise<{ staff: StaffMember[]; limit: number }> {
  const r = await apiFetch<{ staff: any[]; limit?: number }>('/restaurants/me/staff');
  return { staff: (r.staff ?? []).map(mapStaff), limit: Number(r.limit ?? 10) };
}

/** Adds a person who can then sign in with their own phone number (same SMS code). */
export async function addStaff(input: { name: string; phone: string; role: Exclude<StaffRole, 'owner'> }): Promise<StaffMember> {
  const r = await apiFetch<{ staff: any }>('/restaurants/me/staff', { method: 'POST', body: input });
  return mapStaff(r.staff);
}

/** Changes a person's name, role, or switches them off/on (off ends their session at once). The phone number can't change. */
export async function updateStaff(id: number, changes: { name?: string; role?: Exclude<StaffRole, 'owner'>; active?: boolean }): Promise<StaffMember> {
  const r = await apiFetch<{ staff: any }>(`/restaurants/me/staff/${id}`, { method: 'PATCH', body: changes });
  return mapStaff(r.staff);
}

/** Removes the person for good and frees their phone number. */
export function removeStaff(id: number) {
  return apiFetch<unknown>(`/restaurants/me/staff/${id}`, { method: 'DELETE' });
}
