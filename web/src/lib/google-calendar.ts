import 'server-only';
import { dublinToUtc, TZ } from './time';

// Google Calendar access with OAuth (refresh token held in server environment variables only).
// If the variables are missing the calendar is simply "not connected" and the site keeps working.
const env = () => ({
  clientId: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  refreshToken: process.env.GOOGLE_REFRESH_TOKEN,
  calendarId: process.env.GOOGLE_CALENDAR_ID,
});

export const calendarConnected = () => Object.values(env()).every(Boolean);

let cached: { token: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;
  const { clientId, clientSecret, refreshToken } = env();
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId!, client_secret: clientSecret!, refresh_token: refreshToken!, grant_type: 'refresh_token' }),
    signal: AbortSignal.timeout(8000),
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
  });
  return res;
}

type Range = { start: Date; end: Date };
type GEvent = { status?: string; transparency?: string; start?: { date?: string; dateTime?: string }; end?: { date?: string; dateTime?: string } };

const allDayToUtc = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return dublinToUtc(y, m, d);
};

// Busy time on the professional's calendar (events marked "free" and cancelled ones are ignored).
// Returns null when the calendar is not connected. Throws on errors so callers can fail closed.
export async function getBusyRanges(from: Date, to: Date): Promise<Range[] | null> {
  if (!calendarConnected()) return null;
  const calendarId = encodeURIComponent(env().calendarId!);
  const busy: Range[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < 5; page++) {
    const qs = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: 'true', maxResults: '250' });
    if (pageToken) qs.set('pageToken', pageToken);
    const res = await api(`/calendars/${calendarId}/events?${qs}`);
    if (!res.ok) throw new Error(`Google events.list failed (${res.status})`);
    const data = (await res.json()) as { items?: GEvent[]; nextPageToken?: string };
    for (const ev of data.items ?? []) {
      if (ev.status === 'cancelled' || ev.transparency === 'transparent') continue;
      const start = ev.start?.dateTime ? new Date(ev.start.dateTime) : ev.start?.date ? allDayToUtc(ev.start.date) : null;
      const end = ev.end?.dateTime ? new Date(ev.end.dateTime) : ev.end?.date ? allDayToUtc(ev.end.date) : null;
      if (start && end) busy.push({ start, end });
    }
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return busy;
}

// Creates an event and returns its id (null if the calendar is not connected).
// Keep the text minimal: no health or contact data goes to Google.
export async function createCalendarEvent(input: { summary: string; description: string; start: Date; end: Date }): Promise<string | null> {
  if (!calendarConnected()) return null;
  const calendarId = encodeURIComponent(env().calendarId!);
  const res = await api(`/calendars/${calendarId}/events?sendUpdates=none`, {
    method: 'POST',
    body: JSON.stringify({
      summary: input.summary,
      description: input.description,
      start: { dateTime: input.start.toISOString(), timeZone: TZ },
      end: { dateTime: input.end.toISOString(), timeZone: TZ },
    }),
  });
  if (!res.ok) throw new Error(`Google events.insert failed (${res.status})`);
  return ((await res.json()) as { id: string }).id;
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  if (!calendarConnected()) return;
  const calendarId = encodeURIComponent(env().calendarId!);
  const res = await api(`/calendars/${calendarId}/events/${encodeURIComponent(eventId)}?sendUpdates=none`, { method: 'DELETE' });
  if (!res.ok && res.status !== 404 && res.status !== 410) throw new Error(`Google events.delete failed (${res.status})`);
}
