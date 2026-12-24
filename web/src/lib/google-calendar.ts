import 'server-only';
import { dublinToUtc, morningReminderMinutes, TZ } from './time';
import { privateAgendaUrl } from './appointment-reminders';
import { siteUrl } from './email';
import { calendarEventPayload, collectBusyRanges } from './calendar-data';

// Google Calendar access with OAuth (refresh token held in server environment variables only).
// With no Google variables the calendar is intentionally disconnected. Partial configuration must
// fail closed instead of silently allowing bookings against an unchecked external calendar.
const env = () => ({
  clientId: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  refreshToken: process.env.GOOGLE_REFRESH_TOKEN,
  calendarId: process.env.GOOGLE_CALENDAR_ID,
});

export const calendarConnected = () => Object.values(env()).every(Boolean);

function ensureCalendar(): boolean {
  if (calendarConnected()) return true;
  if (Object.values(env()).some(Boolean)) throw new Error('Incomplete calendar configuration');
  return false;
}

let cached: { token: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;
  const { clientId, clientSecret, refreshToken } = env();
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId!, client_secret: clientSecret!, refresh_token: refreshToken!, grant_type: 'refresh_token' }),
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Google token refresh failed (${res.status})`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return cached.token;
}

async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`https://www.googleapis.com/calendar/v3${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
  });
  return res;
}

type Range = { start: Date; end: Date };

const allDayToUtc = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return dublinToUtc(y, m, d);
};

// Busy time on the professional's calendar (events marked "free" and cancelled ones are ignored).
// Returns null when the calendar is not connected. Throws on errors so callers can fail closed.
export async function getBusyRanges(from: Date, to: Date): Promise<Range[] | null> {
  if (!ensureCalendar()) return null;
  const calendarId = encodeURIComponent(env().calendarId!);
  return collectBusyRanges(async (pageToken) => {
    // Request only timing/transparency fields, not event names, descriptions or attendees.
    const qs = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: 'true', maxResults: '250', fields: 'nextPageToken,items(status,transparency,start(date,dateTime),end(date,dateTime))' });
    if (pageToken) qs.set('pageToken', pageToken);
    const res = await api(`/calendars/${calendarId}/events?${qs}`);
    if (!res.ok) throw new Error(`Google events.list failed (${res.status})`);
    return res.json();
  }, allDayToUtc);
}

// A retry of a provider call with a lost response must reconcile the same opaque
// ID instead of creating a second event or confirming a different event.
async function existingCalendarEvent(input: { eventId: string; start: Date; end: Date }): Promise<boolean> {
  if (!ensureCalendar()) throw new Error('Calendar configuration missing');
  const calendarId = encodeURIComponent(env().calendarId!);
  const qs = new URLSearchParams({ fields: 'id,status,summary,visibility,start(dateTime),end(dateTime)' });
  const res = await api(`/calendars/${calendarId}/events/${encodeURIComponent(input.eventId)}?${qs}`);
  if (res.status === 404) return false;
  if (!res.ok) throw new Error('Calendar event lookup failed');
  const event = await res.json() as {id?: string; status?: string; summary?: string; visibility?: string; start?: {dateTime?: string}; end?: {dateTime?: string}};
  if (event.id !== input.eventId || event.status === 'cancelled' || event.summary !== 'Reserved' || event.visibility !== 'private'
    || Date.parse(event.start?.dateTime ?? '') !== input.start.getTime() || Date.parse(event.end?.dateTime ?? '') !== input.end.getTime()) {
    throw new Error('Calendar event requires manual reconciliation');
  }
  return true;
}

// The caller persists a random calendar event ID before issuing the request; even a network
// timeout leaves an ID that can be reconciled or deleted. Only an opaque busy block is sent.
export async function createCalendarEvent(input: { eventId: string; start: Date; end: Date }): Promise<void> {
  if (!ensureCalendar()) throw new Error('Calendar configuration missing');
  const calendarId = encodeURIComponent(env().calendarId!);
  if (await existingCalendarEvent(input)) return;
  const busy = await getBusyRanges(input.start, input.end);
  if (!busy || busy.some((b) => input.start < b.end && input.end > b.start)) {
    // Another concurrent retry may have created our own event since the first lookup.
    if (await existingCalendarEvent(input)) return;
    throw new Error('Calendar time no longer available');
  }
  // Enable only after verifying the calendar-owning OAuth mailbox receives reminders.
  const minutes = morningReminderMinutes(input.start, new Date());
  const adminUrl = privateAgendaUrl(siteUrl());
  const reminder = process.env.GOOGLE_CALENDAR_MORNING_REMINDERS === 'true' && minutes !== null && adminUrl
    ? { minutes, adminUrl } : undefined;
  const res = await api(`/calendars/${calendarId}/events?sendUpdates=none&fields=id`, {
    method: 'POST',
    body: JSON.stringify(calendarEventPayload(input, TZ, reminder)),
  });
  if (res.status === 409 && await existingCalendarEvent(input)) return;
  if (!res.ok) throw new Error(`Google events.insert failed (${res.status})`);
  const data = (await res.json()) as { id?: string };
  if (data.id !== input.eventId) throw new Error('Calendar event ID did not match expected ID');
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  if (!ensureCalendar()) throw new Error('Calendar configuration missing');
  const calendarId = encodeURIComponent(env().calendarId!);
  const res = await api(`/calendars/${calendarId}/events/${encodeURIComponent(eventId)}?sendUpdates=none`, { method: 'DELETE' });
  if (!res.ok && res.status !== 404 && res.status !== 410) throw new Error(`Google events.delete failed (${res.status})`);
}
