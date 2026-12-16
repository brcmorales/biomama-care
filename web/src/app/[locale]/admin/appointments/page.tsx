import { getTranslations, setRequestLocale } from 'next-intl/server';
import { adminCancelAppointmentAction } from '@/actions/admin';
import ConfirmSubmit from '@/components/ConfirmSubmit';
import { Link } from '@/i18n/navigation';
import { ACTIVE_STATUSES } from '@/lib/availability';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { TZ } from '@/lib/time';

const FILTERS = ['upcoming', 'past', 'cancelled'] as const;
type Filter = (typeof FILTERS)[number];
const LIMIT = 100;

export default async function AdminAppointments({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin(locale);
  const t = await getTranslations('admin.appts');
  const ts = await getTranslations('admin');

  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);
  // Only known values are used: anything else falls back to the default filter.
  const filter: Filter = FILTERS.find((f) => f === one(sp.f)) ?? 'upcoming';
  const error = one(sp.error);
  const knownErrors = ['invalid', 'notFound'];

  const now = new Date();
  const where =
    filter === 'upcoming'
      ? { startsAt: { gte: now }, status: { in: ACTIVE_STATUSES } }
      : filter === 'past'
        ? { startsAt: { lt: now }, status: { not: 'CANCELLED' as const } }
        : { status: 'CANCELLED' as const };

  const rows = await db.appointment.findMany({
    where,
    orderBy: { startsAt: filter === 'upcoming' ? 'asc' : 'desc' },
    take: LIMIT,
    select: {
      id: true,
      startsAt: true,
      status: true,
      priceCents: true,
      client: { select: { fullName: true, email: true, phone: true } },
      service: { select: { nameEn: true, namePt: true } },
    },
  });

  const fmt = new Intl.DateTimeFormat(locale === 'pt' ? 'pt-PT' : 'en-IE', { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ });
  const euro = new Intl.NumberFormat(locale === 'pt' ? 'pt-PT' : 'en-IE', { style: 'currency', currency: 'EUR' });

  return (
    <>
      <h1>{t('title')}</h1>
      <p className="lead">{t('intro')}</p>

      {sp.cancelled === '1' && <p className="okmsg" role="status">{t('cancelledOk')}</p>}
      {sp.calendar === 'failed' && <p className="note" role="alert">{t('calendarFailed')}</p>}
      {error && <p className="note" role="alert">{knownErrors.includes(error) ? t(`errors.${error}`) : t('errors.invalid')}</p>}

      <nav className="admin-tabs" aria-label={t('title')} style={{ marginTop: '1rem' }}>
        {FILTERS.map((f) => (
          <Link key={f} href={{ pathname: '/admin/appointments', query: { f } }} aria-current={f === filter ? 'page' : undefined} style={f === filter ? { background: 'var(--pink)' } : undefined}>
            {t(`filters.${f}`)}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p>{t('empty')}</p>
      ) : (
        <div className="tablewrap">
          <table className="table">
            <thead>
              <tr>
                <th>{ts('when')}</th><th>{ts('client')}</th><th>{t('contact')}</th><th>{ts('service')}</th><th>{ts('statusLabel')}</th><th><span className="sr-only">{t('actions')}</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td>{fmt.format(a.startsAt)}</td>
                  <td>{a.client.fullName}</td>
                  <td>
                    <a href={`mailto:${a.client.email}`}>{a.client.email}</a>
                    {a.client.phone && <><br />{a.client.phone}</>}
                  </td>
                  <td>
                    {locale === 'pt' ? a.service.namePt : a.service.nameEn}
                    {a.priceCents !== null && <><br /><small>{euro.format(a.priceCents / 100)}</small></>}
                  </td>
                  <td>{ts(`status.${a.status}`)}</td>
                  <td>
                    {(a.status === 'PENDING' || a.status === 'CONFIRMED') && (
                      <form action={adminCancelAppointmentAction}>
                        <input type="hidden" name="id" value={a.id} />
                        <ConfirmSubmit className="btn ghost small" message={t('confirm')}>{t('cancel')}</ConfirmSubmit>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length === LIMIT && <p className="note">{t('limitNote', { n: LIMIT })}</p>}
      <p className="note" style={{ marginTop: '1rem' }}>{t('notifyNote')}</p>
    </>
  );
}
