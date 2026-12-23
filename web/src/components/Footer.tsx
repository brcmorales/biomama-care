import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

import { instagramUrl, whatsappUrl } from '@/config/social';
import { business } from '@/config/business';

const WHATSAPP = whatsappUrl();
const EMAIL = business.contactEmail;

export default async function Footer() {
  const t = await getTranslations('footer');
  const ti = await getTranslations('instagram');
  const tw = await getTranslations('whatsapp');

  return (
    <footer className="footer">
      <div className="wrap grid cols-3">
        <div>
          <h3>Biomama Care</h3>
          <p>{t('about')}</p>
          <p><em>{t('slogan')}</em></p>
        </div>
        <div>
          <h3>{t('talk')}</h3>
          <ul>
            {WHATSAPP && <li><a href={WHATSAPP} rel="noopener noreferrer" target="_blank">{tw('label')}</a></li>}
            <li><a href={instagramUrl} rel="noopener noreferrer" referrerPolicy="no-referrer" target="_blank">{ti('button')} · @biomama_care</a></li>
            {EMAIL && <li><a href={`mailto:${EMAIL}`}>{EMAIL}</a></li>}
          </ul>
        </div>
        <div>
          <h3>{t('legal')}</h3>
          <ul>
            <li><Link href="/privacy">{t('privacy')}</Link></li>
            <li><Link href="/cookies">{t('cookies')}</Link></li>
            <li><Link href="/terms">{t('terms')}</Link></li>
          </ul>
        </div>
      </div>
      <div className="wrap small">
        <p>{t('disclaimer')}</p>
        <p>© {new Date().getFullYear()} Biomama Care · Dublin, Ireland</p>
      </div>
    </footer>
  );
}
