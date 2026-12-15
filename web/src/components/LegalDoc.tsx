import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LEGAL, type LegalDocId } from '@/content/legal';
import { fillLegal, legalIsReviewed } from '@/lib/legal';
import Markdown from './Markdown';

export async function legalMetadata(locale: string, doc: LegalDocId) {
  const t = await getTranslations({ locale, namespace: 'legal' });
  return { title: `${t(`titles.${doc}`)} - Biomama Care` };
}

export default async function LegalDoc({ doc, locale }: { doc: LegalDocId; locale: string }) {
  setRequestLocale(locale);
  const t = await getTranslations('legal');
  const source = fillLegal(LEGAL[doc][locale === 'pt' ? 'pt' : 'en']);
  return (
    <section className="section">
      <div className="wrap legal">
        {!legalIsReviewed() && <p className="draftbanner" role="note">{t('draft')}</p>}
        <Markdown source={source} />
      </div>
    </section>
  );
}
