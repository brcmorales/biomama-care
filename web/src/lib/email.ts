import 'server-only';

// Transactional e-mail through Resend's HTTP API (no extra package needed).
// If it is not configured the site keeps working: in development the message is printed to the
// server console; in production nothing is printed (a link is a credential and must not reach logs).
const isProd = () => process.env.NODE_ENV === 'production';

export const siteUrl = () => (process.env.SITE_URL ?? (isProd() ? '' : 'http://localhost:3000')).replace(/\/+$/, '');

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && siteUrl());
}

// Links are built from SITE_URL, never from request headers (prevents host-header poisoning).
export function buildLink(lang: string, path: string, token: string): string {
  const prefix = lang === 'pt' ? '/pt' : '';
  return `${siteUrl()}${prefix}${path}?token=${encodeURIComponent(token)}`;
}

export async function sendEmail(input: { to: string; subject: string; text: string; html?: string }): Promise<void> {
  if (!emailConfigured()) {
    if (!isProd()) console.log(`\n[e-mail not configured - dev preview]\nTo: ${input.to}\nSubject: ${input.subject}\n\n${input.text}\n`);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [input.to], subject: input.subject, text: input.text, html: input.html }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`E-mail provider error (${res.status})`);
}
