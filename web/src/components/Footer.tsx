import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_URL;
const INSTAGRAM = process.env.NEXT_PUBLIC_INSTAGRAM_URL;
const EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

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
            {INSTAGRAM && <li><a href={INSTAGRAM} rel="noopener noreferrer" target="_blank">{ti('button')}</a></li>}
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
