import { getTranslations, setRequestLocale } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/db';

export default async function AdminDashboard({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin(locale); // layouts do not re-run on every navigation: guard each page too
  const t = await getTranslations('admin');

  const now = new Date();
  const since = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
  const active = { in: ['PENDING', 'CONFIRMED'] as ('PENDING' | 'CONFIRMED')[] };
  const [clients, newClients, upcomingCount, noPrice, upcoming] = await Promise.all([
    db.user.count({ where: { role: 'CLIENT', deletedAt: null } }),
    db.user.count({ where: { role: 'CLIENT', deletedAt: null, createdAt: { gte: since } } }),
    db.appointment.count({ where: { startsAt: { gte: now }, status: active } }),
    db.service.count({ where: { isActive: true, priceCents: null } }),
    db.appointment.findMany({
      where: { startsAt: { gte: now }, status: active },
      orderBy: { startsAt: 'asc' },
      take: 10,
      select: { id: true, startsAt: true, status: true, client: { select: { fullName: true } }, service: { select: { nameEn: true, namePt: true } } },
    }),
  ]);

  const fmt = new Intl.DateTimeFormat(locale === 'pt' ? 'pt-PT' : 'en-IE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Dublin' });
  const stats: [string, number][] = [
    [t('stats.clients'), clients],
    [t('stats.newClients'), newClients],
    [t('stats.upcoming'), upcomingCount],
    [t('stats.noPrice'), noPrice],
  ];

  return (
    <>
      <h1>{t('nav.dashboard')}</h1>
      <div className="grid cols-4">
        {stats.map(([label, value]) => (
          <div className="card stat" key={label}><strong>{value}</strong><span>{label}</span></div>
        ))}
      </div>
      <h2 style={{ marginTop: '2.5rem' }}>{t('upcomingTitle')}</h2>
      {upcoming.length === 0 ? (
        <p>{t('noUpcoming')}</p>
      ) : (
        <div className="tablewrap">
          <table className="table">
            <thead><tr><th>{t('when')}</th><th>{t('client')}</th><th>{t('service')}</th><th>{t('statusLabel')}</th></tr></thead>
            <tbody>
              {upcoming.map((a) => (
                <tr key={a.id}>
                  <td>{fmt.format(a.startsAt)}</td>
                  <td>{a.client.fullName}</td>
                  <td>{locale === 'pt' ? a.service.namePt : a.service.nameEn}</td>
                  <td>{t(`status.${a.status}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
