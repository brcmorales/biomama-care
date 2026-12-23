// External navigation only: no pixel, embedded feed, SDK or third-party request before a click.
export const instagramUrl = 'https://www.instagram.com/biomama_care/';

export function whatsappUrl(value = process.env.NEXT_PUBLIC_WHATSAPP_URL): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.origin !== 'https://wa.me' || url.username || url.password || !/^\/\d{7,15}\/?$/.test(url.pathname)) return undefined;
    // Do not pre-fill a message containing personal or medical information.
    return `https://wa.me${url.pathname}`;
  } catch {
    return undefined;
  }
}
