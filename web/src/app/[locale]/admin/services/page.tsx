import { getTranslations, setRequestLocale } from 'next-intl/server';
import ServiceForm from '@/components/ServiceForm';
import { requireAdmin } from '@/lib/auth';
import { listServices } from '@/lib/services';

export default async function AdminServices({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin(locale);
  const t = await getTranslations('admin');
  const services = await listServices({ onlyActive: false });

  return (
    <>
      <h1>{t('servicesTitle')}</h1>
      <p className="lead">{t('servicesIntro')}</p>
      {services.length === 0 && <p>{t('noServices')}</p>}
      {services.map((s) => (
        <ServiceForm key={s.id} service={s} />
      ))}
    </>
  );
}
