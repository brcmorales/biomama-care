// Pure calendar payload and pagination helpers. They never call a remote service.
type Range = { start: Date; end: Date };
type GEvent = {
  status?: string;
  transparency?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
};
type CalendarPage = { items?: GEvent[]; nextPageToken?: string };

function parseEventBoundary(
  value: GEvent['start'],
  allDayToUtc: (date: string) => Date,
): Date | null {
  if (value?.dateTime) {
    // Do not interpret a provider timestamp in the local server's time zone.
    if (!/(?:Z|[+-]\d{2}:\d{2})$/i.test(value.dateTime)) return null;
    return new Date(value.dateTime);
  }
  if (value?.date && /^\d{4}-\d{2}-\d{2}$/.test(value.date)) {
    const date = new Date(value.date + 'T00:00:00.000Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value.date) return null;
    return allDayToUtc(value.date);
  }
  return null;
}

// Never return partially accumulated availability. A broken response or more than
// five pages must pause booking, even if earlier pages contained no busy periods.
export async function collectBusyRanges(
  fetchPage: (token?: string) => Promise<CalendarPage>,
  allDayToUtc: (date: string) => Date,
): Promise<Range[]> {
  const busy: Range[] = [];
  const seenTokens = new Set<string>();
  let pageToken: string | undefined;

  for (let page = 0; page < 5; page++) {
    const data = await fetchPage(pageToken);
    if (!data || typeof data !== 'object' || Array.isArray(data) || (data.items !== undefined && !Array.isArray(data.items))) {
      throw new Error('Invalid calendar page');
    }
    for (const ev of data.items ?? []) {
      if (ev.status === 'cancelled' || ev.transparency === 'transparent') continue;
      const start = parseEventBoundary(ev.start, allDayToUtc);
      const end = parseEventBoundary(ev.end, allDayToUtc);
      if (!start || !end || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start >= end) {
        throw new Error('Invalid busy event range');
      }
      busy.push({ start, end });
    }

    pageToken = data.nextPageToken;
    if (pageToken === undefined) return busy;
    if (typeof pageToken !== 'string' || !pageToken || seenTokens.has(pageToken)) {
      throw new Error('Invalid calendar pagination token');
    }
    seenTokens.add(pageToken);
  }
  throw new Error('Calendar response exceeded safe pagination limit');
}

// Data minimisation: no personal name, contact, service title, appointment or
// account ID, notes, or health data is passed into or included in the event.
export function calendarEventPayload(input: { eventId: string; start: Date; end: Date }, timezone: string, reminder?: { minutes: number; adminUrl: string }) {
  return {
    id: input.eventId,
    summary: 'Reserved',
    visibility: 'private',
    transparency: 'opaque',
    start: { dateTime: input.start.toISOString(), timeZone: timezone },
    end: { dateTime: input.end.toISOString(), timeZone: timezone },
    ...(reminder ? {
      description: 'Open the private appointment dashboard (sign-in required): ' + reminder.adminUrl,
      reminders: { useDefault: false, overrides: [{ method: 'email', minutes: reminder.minutes }] },
    } : {}),
  };
}
