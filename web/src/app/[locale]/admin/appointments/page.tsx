import { getTranslations, setRequestLocale } from 'next-intl/server';
import { adminCancelAppointmentAction, adminConfirmAppointmentAction, adminRemoveAppointmentContactAction } from '@/actions/admin';
import ConfirmSubmit from '@/components/ConfirmSubmit';
import { Link } from '@/i18n/navigation';
import { ACTIVE_STATUSES } from '@/lib/availability';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { dublinToday, dublinToUtc, TZ } from '@/lib/time';
import { confirmationMessage, whatsappChatLink } from '@/lib/whatsapp-contact';
import { bookingContactConfigured, decryptBookingContact } from '@/lib/appointment-contact';

const FILTERS = ['today', 'upcoming', 'past', 'cancelled'] as const;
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
  const rawReference = one(sp.reference)?.trim();
  const reference = rawReference && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(rawReference) ? rawReference.toLowerCase() : null;
  const knownErrors = ['invalid', 'notFound', 'contactInvalid', 'confirmationPaused', 'confirmationCalendar'];

  const now = new Date();
  const day = dublinToday(now);
  const today = dublinToUtc(day.y, day.m, day.d);
  const tomorrow = dublinToUtc(day.y, day.m, day.d + 1);
  const where =
    filter === 'today'
      ? { startsAt: { gte: today, lt: tomorrow }, status: { in: ACTIVE_STATUSES } }
      : filter === 'upcoming'
      ? { startsAt: { gte: now }, status: { in: ACTIVE_STATUSES } }
      : filter === 'past'
        ? { startsAt: { lt: now }, status: { not: 'CANCELLED' as const } }
        : { status: 'CANCELLED' as const };

  const rows = await db.appointment.findMany({
    where: reference ? { id: reference } : where,
    orderBy: { startsAt: (filter === 'upcoming' || filter === 'today') ? 'asc' : 'desc' },
    take: LIMIT,
    select: {
      id: true,
      startsAt: true,
      status: true,
      priceCents: true,
      whatsappContactEncrypted: true,
      client: { select: { fullName: true, email: true, language: true } },
      service: { select: { nameEn: true, namePt: true } },
    },
  });

  const contactEnabled = bookingContactConfigured();
  const fmt = new Intl.DateTimeFormat(locale === 'pt' ? 'pt-PT' : 'en-IE', { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ });
  const euro = new Intl.NumberFormat(locale === 'pt' ? 'pt-PT' : 'en-IE', { style: 'currency', currency: 'EUR' });

  return (
    <>
      <h1>{t('title')}</h1>
      <p className="lead">{t('intro')}</p>

      {sp.confirmed === '1' && <p className="okmsg" role="status">{t('confirmedOk')}</p>}
      {sp.reminder === 'late' && <p className="note" role="alert">{t('reminderLate')}</p>}
      {sp.contact === 'updated' && <p className="okmsg" role="status">{t('contactSaved')}</p>}
      {sp.cancelled === '1' && <p className="okmsg" role="status">{t('cancelledOk')}</p>}
      {sp.calendar === 'failed' && <p className="note" role="alert">{t('calendarFailed')}</p>}
      {error && <p className="note" role="alert">{knownErrors.includes(error) ? t(`errors.${error}`) : t('errors.invalid')}</p>}

      <form method="get" className="form" style={{ maxWidth: '40rem', marginTop: '1rem' }}>
        <label>{t('findReference')}<input name="reference" type="text" maxLength={36} autoComplete="off" required /></label>
        <button className="btn small" type="submit">{t('findBooking')}</button>
        {rawReference && !reference && <p role="alert" className="note">{t('errors.contactInvalid')}</p>}
        {reference && <p className="note">{t('referenceResult')}</p>}
      </form>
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
              {rows.map((a) => {
                const phone = decryptBookingContact(a.id, a.whatsappContactEncrypted);
                const chat = a.status === 'CONFIRMED' && phone ? whatsappChatLink(phone, confirmationMessage(a.client.language)) : null;
                return (
                <tr key={a.id}>
                  <td>{fmt.format(a.startsAt)}</td>
                  <td>{a.client.fullName}<br /><small>{a.id}</small></td>
                  <td>
                    {a.client.email && <a href={`mailto:${a.client.email}`}>{a.client.email}</a>}
                    {phone && <><br />{phone}</>}
                    {chat && <><br /><a className="btn ghost small" href={chat} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{t('confirmWhatsApp')}</a></>}
                    {contactEnabled && phone && a.status === 'PENDING' && (
                      <details>
                        <summary>{t('verifyBooking')}</summary>
                        <form action={adminConfirmAppointmentAction} className="form">
                          <input type="hidden" name="id" value={a.id} />
                          <label>{t('bookingReference')}<input name="reference" autoComplete="off" maxLength={36} required /></label>
                          <label>{t('whatsAppNumber')}<input type="tel" name="phone" placeholder="+353..." autoComplete="off" maxLength={24} required /></label>
                          <label className="check"><input type="checkbox" name="customerInitiated" required /><span>{t('customerInitiated')}</span></label>
                          <button type="submit" className="btn ghost small">{t('confirmInCalendar')}</button>
                        </form>
                      </details>
                    )}
                    {a.whatsappContactEncrypted && (
                      <form action={adminRemoveAppointmentContactAction}>
                        <input type="hidden" name="id" value={a.id} />
                        <button type="submit" className="btn ghost small">{t('removeContact')}</button>
                      </form>
                    )}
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
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {rows.length === LIMIT && <p className="note">{t('limitNote', { n: LIMIT })}</p>}
      <p className="note" style={{ marginTop: '1rem' }}>{t('notifyNote')}</p>
    </>
  );
}
