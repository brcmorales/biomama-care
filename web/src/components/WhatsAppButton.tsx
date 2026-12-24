import { getTranslations } from 'next-intl/server';
import { whatsappUrl } from '@/config/social';

// Renders only when the client has provided the WhatsApp link (NEXT_PUBLIC_WHATSAPP_URL).
export default async function WhatsAppButton() {
  const url = whatsappUrl();
  if (!url) return null;
  const t = await getTranslations('whatsapp');
  return (
    <a className="wa" href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
      {t('label')}
    </a>
  );
}
