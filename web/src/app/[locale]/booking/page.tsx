import { getTranslations, setRequestLocale } from 'next-intl/server';
import { resendVerificationAction } from '@/actions/account';
import { bookAppointmentAction, cancelAppointmentAction } from '@/actions/booking';
import { Link, redirect } from '@/i18n/navigation';
import { ACTIVE_STATUSES, getAvailableSlots, type DaySlots } from '@/lib/availability';
import { db } from '@/lib/db';
import { listServices } from '@/lib/services';
import { getSessionUser } from '@/lib/session';
import { TZ } from '@/lib/time';
import { emailVerificationRequired } from '@/lib/verification';

const ERRORS = ['taken', 'limit', 'invalid', 'tooLate', 'notFound', 'calendarDown', 'verify'] as const;
const MAX_DAYS_SHOWN = 21;

export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ service?: string; error?: string; booked?: string; cancelled?: string; verified?: string; verification?: string }>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);

  // Booking is only for registered clients: everyone else is sent to log in.
  const user = await getSessionUser();
  if (!user) redirect({ href: { pathname: '/login', query: { next: '/booking' } }, locale });

  const t = await getTranslations('booking');
  const pt = locale === 'pt';
  const loc = pt ? 'pt-PT' : 'en-IE';

  const [services, mine] = await Promise.all([
    listServices({ onlyActive: true }),
    db.appointment.findMany({
      where: { clientId: user!.id, startsAt: { gte: new Date() }, status: { in: ACTIVE_STATUSES } },
      orderBy: { startsAt: 'asc' },
      include: { service: { select: { nameEn: true, namePt: true } } },
    }),
  ]);

  const needsVerify = user!.role === 'CLIENT' && emailVerificationRequired() && !user!.emailVerifiedAt;
  const selected = needsVerify ? undefined : services.find((s) => s.slug === sp.service);
  let days: DaySlots[] = [];
  let calendarDown = false;
  if (selected) {
    try {
      days = (await getAvailableSlots(selected.durationMin)).slice(0, MAX_DAYS_SHOWN);
    } catch (error) {
      console.error('availability failed', error);
      calendarDown = true;
    }
  }

  const error = ERRORS.find((e) => e === sp.error);
  const dayFmt = new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const timeFmt = new Intl.DateTimeFormat(loc, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: TZ });
  const whenFmt = new Intl.DateTimeFormat(loc, { dateStyle: 'full', timeStyle: 'short', timeZone: TZ });

  return (
    <section className="section">
      <div className="wrap">
        <p className="eyebrow">{t('hello', { name: user!.fullName })}</p>
        <h1>{t('title')}</h1>
        <p className="lead">{t('intro')}</p>
        <p className="note">{t.rich('termsNote', { link: (chunks) => <Link href="/terms">{chunks}</Link> })}</p>

        {sp.booked && <p className="okmsg" role="status">{t('booked')}</p>}
        {sp.verified && <p className="okmsg" role="status">{t('verifiedOk')}</p>}
        {sp.verification && <p className="okmsg" role="status">{t('verificationSent')}</p>}
        {sp.cancelled && <p className="okmsg" role="status">{t('cancelled')}</p>}
        {error && <p className="error" role="alert">{t(`errors.${error}`)}</p>}

        {mine.length > 0 && (
          <div style={{ marginTop: '2rem' }}>
            <h2 style={{ fontSize: '1.4rem' }}>{t('mineTitle')}</h2>
            <div className="grid cols-2">
              {mine.map((a) => (
                <article className="card" key={a.id}>
                  <h3>{pt ? a.service.namePt : a.service.nameEn}</h3>
                  <p>{whenFmt.format(a.startsAt)}</p>
                  <form action={cancelAppointmentAction}>
                    <input type="hidden" name="id" value={a.id} />
                    <button className="btn ghost small" type="submit">{t('cancel')}</button>
                  </form>
                </article>
              ))}
            </div>
            <p className="note">{t('cancelNote')}</p>
          </div>
        )}

        {needsVerify && (
          <div className="card" style={{ marginTop: '2rem' }}>
            <h2 style={{ fontSize: '1.4rem' }}>{t('verifyTitle')}</h2>
            <p>{t('verifyText')}</p>
            <form action={resendVerificationAction}>
              <button className="btn small" type="submit">{t('resend')}</button>
            </form>
          </div>
        )}

        {!needsVerify && <>
        <h2 style={{ fontSize: '1.4rem', marginTop: '2.5rem' }}>{t('chooseService')}</h2>
        <div className="grid cols-3">
          {services.map((s) => (
            <article className="card" key={s.id} style={s.id === selected?.id ? { borderColor: 'var(--teal)', borderWidth: 2 } : undefined}>
              <h3>{pt ? s.namePt : s.nameEn}</h3>
              <p>{pt ? s.descriptionPt : s.descriptionEn}</p>
              <Link className="btn small ghost" href={{ pathname: '/booking', query: { service: s.slug } }}>
                {s.id === selected?.id ? t('selected') : t('choose')}
              </Link>
            </article>
          ))}
        </div>

        {selected && (
          <div style={{ marginTop: '2.5rem' }}>
            <h2 style={{ fontSize: '1.4rem' }}>{t('chooseTime')}</h2>
            <p className="note">{t('timezoneNote')}</p>
            {calendarDown && <p className="error" role="alert">{t('errors.calendarDown')}</p>}
            {!calendarDown && days.length === 0 && <p>{t('noSlots')}</p>}
            {days.map(({ day, slots }) => (
              <div key={day.toISOString()} style={{ marginBottom: '1.2rem' }}>
                <h3 style={{ fontSize: '1.05rem', textTransform: 'capitalize' }}>{dayFmt.format(day)}</h3>
                <div className="slots">
                  {slots.map((s) => (
                    <form action={bookAppointmentAction} key={s.toISOString()}>
                      <input type="hidden" name="serviceId" value={selected.id} />
                      <input type="hidden" name="startsAt" value={s.toISOString()} />
                      <button className="slot" type="submit">{timeFmt.format(s)}</button>
                    </form>
                  ))}
                </div>
              </div>
            ))}
            <p className="note">{t('paymentNote')}</p>
          </div>
        )}
        </>}
      </div>
    </section>
  );
}
