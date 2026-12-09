import { apiFetch } from './client';
import { Permission, StaffRole } from '../types';

export interface AuthUser {
  id: number;
  phone: string;
  name: string | null;
  type: 'restaurant';
  /** Set when a staff member (not the owner) signed in. */
  staff_id?: number | null;
  role?: StaffRole;
  permissions?: Permission[];
}

// Restaurants are onboarded by admin only: verifying an un-onboarded phone
// returns 404 instead of creating an account.
const PURPOSE = 'restaurant_login';

export function requestOtp(phone: string) {
  return apiFetch<{ message: string; expires_in_minutes: number }>('/auth/otp/request', {
    method: 'POST',
    auth: false,
    body: { phone, purpose: PURPOSE },
    // The server waits for the SMS provider before it answers, so allow more than the default 15s
    // (aborting early shows an error even though the text message may still arrive).
    timeoutMs: 30000,
  });
}

export function verifyOtp(phone: string, otp: string) {
  return apiFetch<{ token: string; user: AuthUser }>('/auth/otp/verify', {
    method: 'POST',
    auth: false,
    body: { phone, otp, purpose: PURPOSE },
  });
}

export function fetchSession(timeoutMs?: number) {
  return apiFetch<{ user: AuthUser }>('/auth/session', { timeoutMs });
}

// Sending the push token lets the backend stop notifying this device.
export function logoutRequest(deviceToken?: string | null) {
  return apiFetch<unknown>('/auth/logout', { method: 'POST', body: deviceToken ? { device_token: deviceToken } : {} });
}
