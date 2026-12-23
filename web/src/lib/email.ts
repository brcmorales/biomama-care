import 'server-only';

const isProd = () => process.env.NODE_ENV === 'production';

// Never derive a credential-bearing URL from request/forwarded headers. Require a
// bare HTTPS origin in production, with no userinfo, path, query or fragment.
export function siteUrl(): string {
  const raw = process.env.SITE_URL ?? (isProd() ? '' : 'http://localhost:3000');
  try {
    const url = new URL(raw);
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/') return '';
    if (url.protocol !== 'https:' && (isProd() || url.protocol !== 'http:')) return '';
    return url.origin;
  } catch { return ''; }
}

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim() && siteUrl());
}

export function buildLink(lang: string, path: string, token: string): string {
  if (!siteUrl() || !['/reset-password', '/verify-email'].includes(path)) throw new Error('Invalid account link configuration');
  const prefix = lang === 'pt' ? '/pt' : '/en';
  return `${siteUrl()}${prefix}${path}?token=${encodeURIComponent(token)}`;
}

export async function sendEmail(input: { to: string; subject: string; text: string; html?: string }): Promise<void> {
  if (!emailConfigured()) {
    // Local development only; never print links or personal data to production logs.
    if (!isProd()) {
      console.log(`\n[e-mail not configured - dev preview]\nTo: ${input.to}\nSubject: ${input.subject}\n\n${input.text}\n`);
      return;
    }
    throw new Error('Transactional email is not configured');
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [input.to], subject: input.subject, text: input.text, html: input.html }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`E-mail provider error (${res.status})`);
}
