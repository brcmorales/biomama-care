// No customer identifiers, phone, token or health information in the alert.
export function privateAgendaUrl(origin: string): string | null {
  try {
    const u = new URL(origin);
    if (u.protocol !== 'https:' || u.username || u.password || u.pathname !== '/' || u.search || u.hash) return null;
    return u.origin + '/pt/login?next=%2Fadmin%2Fappointments%3Ff%3Dtoday';
  } catch { return null; }
}
