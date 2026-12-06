import { API_BASE_URL } from './config';
import { apiFetch } from './client';
import { getToken } from './token';
import { SupportAttachment, SupportCategory, SupportContact, SupportMessage, SupportStatus, SupportTicket } from '../types';

const CATEGORIES: SupportCategory[] = ['not_receiving_orders', 'login_problem', 'payment_settlement', 'order_cancelled', 'technical', 'menu_or_prices', 'documents', 'other'];
const STATUSES: SupportStatus[] = ['open', 'in_progress', 'resolved'];

function mapTicket(t: any): SupportTicket {
  return {
    id: Number(t.id),
    reference: String(t.reference ?? ''),
    category: (CATEGORIES as string[]).includes(t.category) ? (t.category as SupportCategory) : 'other',
    orderId: t.order_id == null ? null : Number(t.order_id),
    status: (STATUSES as string[]).includes(t.status) ? (t.status as SupportStatus) : 'open',
    message: String(t.message ?? ''),
    messageCount: Number(t.message_count ?? 1),
    lastMessageBy: t.last_message_by === 'admin' ? 'admin' : 'partner',
    lastMessageAt: t.last_message_at ?? t.created_at ?? null,
    createdAt: String(t.created_at ?? ''),
    resolvedAt: t.resolved_at ?? null,
  };
}

function mapAttachment(a: any): SupportAttachment {
  return { id: Number(a.id), name: String(a.name ?? 'attachment'), contentType: String(a.content_type ?? ''), size: Number(a.size ?? 0) };
}

function mapMessage(m: any): SupportMessage {
  return {
    id: Number(m.id),
    author: m.author === 'admin' ? 'admin' : 'partner',
    body: String(m.body ?? ''),
    createdAt: String(m.created_at ?? ''),
    attachments: Array.isArray(m.attachments) ? m.attachments.map(mapAttachment) : [],
  };
}

/** How to reach Fengle by phone / WhatsApp / email. Public (works before login); a field is null until Fengle sets it. */
export async function fetchSupportContact(): Promise<SupportContact> {
  const c = await apiFetch<any>('/support/contact', { auth: false });
  const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  return { phone: text(c?.phone), whatsapp: text(c?.whatsapp), email: text(c?.email), hours: text(c?.hours) };
}

export async function fetchTickets(): Promise<SupportTicket[]> {
  const { tickets } = await apiFetch<{ tickets: any[] }>('/restaurants/me/support-tickets');
  return tickets.map(mapTicket);
}

export async function fetchTicket(id: number): Promise<{ ticket: SupportTicket; messages: SupportMessage[] }> {
  const { ticket, messages } = await apiFetch<{ ticket: any; messages: any[] }>(`/restaurants/me/support-tickets/${id}`);
  return { ticket: mapTicket(ticket), messages: (messages ?? []).map(mapMessage) };
}

function attachmentsForm(form: FormData, uris: string[]) {
  uris.forEach((uri, i) => {
    form.append('attachments', { uri, name: `screenshot-${i + 1}.jpg`, type: 'image/jpeg' } as unknown as Blob);
  });
}

export async function createTicket(input: { category: SupportCategory; orderId?: number | null; message: string; attachmentUris: string[] }): Promise<SupportTicket> {
  const form = new FormData();
  form.append('category', input.category);
  form.append('message', input.message.trim());
  if (input.orderId) form.append('order_id', String(input.orderId));
  attachmentsForm(form, input.attachmentUris);
  const { ticket } = await apiFetch<{ ticket: any }>('/restaurants/me/support-tickets', { method: 'POST', body: form, timeoutMs: 60000 });
  return mapTicket(ticket);
}

/** A follow-up on an existing complaint (replying to a resolved one reopens it). */
export async function sendMessage(ticketId: number, message: string, attachmentUris: string[]): Promise<void> {
  const form = new FormData();
  form.append('message', message.trim());
  attachmentsForm(form, attachmentUris);
  await apiFetch(`/restaurants/me/support-tickets/${ticketId}/messages`, { method: 'POST', body: form, timeoutMs: 60000 });
}

/** An attachment is private: the image is fetched with the owner's token, so hand <Image> the uri AND the header. */
export function attachmentSource(ticketId: number, attachmentId: number) {
  const token = getToken();
  return {
    uri: `${API_BASE_URL}/restaurants/me/support-tickets/${ticketId}/attachments/${attachmentId}`,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  };
}
