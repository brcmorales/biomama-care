import { getTranslations } from 'next-intl/server';

// Renders only when the client has provided the WhatsApp link (NEXT_PUBLIC_WHATSAPP_URL).
export default async function WhatsAppButton() {
  const url = process.env.NEXT_PUBLIC_WHATSAPP_URL;
  if (!url) return null;
  const t = await getTranslations('whatsapp');
  return (
    <a className="wa" href={url} target="_blank" rel="noopener noreferrer">
      {t('label')}
    </a>
  );
}
