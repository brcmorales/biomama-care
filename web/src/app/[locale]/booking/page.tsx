import { getTranslations, setRequestLocale } from 'next-intl/server';
import { resendVerificationAction } from '@/actions/account';
import { bookAppointmentAction, cancelAppointmentAction } from '@/actions/booking';
import { Link, redirect } from '@/i18n/navigation';
import { ACTIVE_STATUSES, getAvailableSlots, type DaySlots } from '@/lib/availability';
import { db } from '@/lib/db';
import { bookingLaunchReady, healthConsentVersion, termsVersion } from '@/lib/booking-consent';
import { formatPrice, listServices } from '@/lib/services';
import { getSessionUser } from '@/lib/session';
import { TZ } from '@/lib/time';
import { bookingIdentityVerified } from '@/lib/verification';
import { instagramUrl, whatsappUrl } from '@/config/social';
import { businessBookingChat } from '@/lib/whatsapp-contact';
import { decryptBookingContact } from '@/lib/appointment-contact';
import BookingPhoneField from '@/components/BookingPhoneField';

const ERRORS = ['taken', 'limit', 'invalid', 'tooLate', 'notFound', 'calendarDown', 'verify', 'paused', 'acceptTerms', 'quoteChanged', 'busy', 'rateLimited', 'phoneInvalid', 'pendingExisting'] as const;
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

  // Visitors can reach the public coming-soon screen without signing in or
  // collecting personal information; existing clients can still manage bookings.
  const user = await getSessionUser();
  const bookingPaused = !bookingLaunchReady();
  if (!user && bookingPaused) {
    const t = await getTranslations('booking');
    return (
      <section className="section">
        <div className="wrap" style={{ maxWidth: 720 }}>
          <div className="card">
            <p className="eyebrow">Biomama Care</p>
            <h1>{t('comingSoonTitle')}</h1>
            <p className="lead">{t('comingSoonText')}</p>
            <a className="btn" href={instagramUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{t('followInstagram')}</a>
            <p className="note">{t('comingSoonNote')}</p>
            <Link className="btn ghost small" href="/services">{t('backToServices')}</Link>
          </div>
        </div>
      </section>
    );
  }
  if (!user) redirect({ href: { pathname: '/login', query: { next: '/booking' } }, locale });

  if (user!.role !== 'CLIENT') redirect({ href: '/admin', locale });

  const t = await getTranslations('booking');
  const pt = locale === 'pt';
  const loc = pt ? 'pt-BR' : 'en-IE';

  const [services, mine] = await Promise.all([
    listServices({ onlyActive: true }),
    db.appointment.findMany({
      where: { clientId: user!.id, startsAt: { gte: new Date() }, status: { in: ACTIVE_STATUSES } },
      orderBy: { startsAt: 'asc' },
      include: { service: { select: { nameEn: true, namePt: true } } },
    }),
  ]);

  const justBooked = mine.find((appointment) => appointment.id === sp.booked);
  const bookedPhone = justBooked ? decryptBookingContact(justBooked.id, justBooked.whatsappContactEncrypted) : null;
  const businessChat = justBooked?.status === 'PENDING' && bookedPhone ? businessBookingChat(whatsappUrl(), locale, justBooked.id, bookedPhone) : null;
  const needsVerify = !bookingIdentityVerified(user!);
  const bookable = (service: { priceCents: number | null; currency: string }) =>
    service.priceCents !== null && service.priceCents >= 0 && service.currency === 'EUR';
  const selected = bookingPaused || needsVerify ? undefined : services.find((s) => s.slug === sp.service && bookable(s));
  let days: DaySlots[] = [];
  let calendarDown = false;
  if (selected) {
    try {
      days = (await getAvailableSlots(selected.durationMin)).slice(0, MAX_DAYS_SHOWN);
    } catch {
      console.error('availability failed');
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

        {justBooked && (
          <div className="card" style={{ marginTop: '1.5rem' }}>
            <p className="okmsg" role="status">{t(justBooked.status === 'PENDING' ? 'bookedPending' : 'booked')}</p>
            <p>{t('bookingReference')}: <strong>{justBooked.id}</strong></p>
            {businessChat && <a className="btn" href={businessChat} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{t('confirmWhatsApp')}</a>}
            {businessChat && <p className="note">{t('whatsAppNote')}</p>}
          </div>
        )}
        {sp.verified && <p className="okmsg" role="status">{t('verifiedOk')}</p>}
        {sp.verification && <p className="okmsg" role="status">{t('verificationSent')}</p>}
        {sp.cancelled && <p className="okmsg" role="status">{t('cancelled')}</p>}
        {error && <p className="error" role="alert">{t(`errors.${error}`)}</p>}

        {mine.length > 0 && (
          <div style={{ marginTop: '2rem' }}>
            <h2 style={{ fontSize: '1.4rem' }}>{t('mineTitle')}</h2>
            <div className="grid cols-2">
              {mine.map((a) => {
                const phone = decryptBookingContact(a.id, a.whatsappContactEncrypted);
                const chat = a.status === 'PENDING' && phone ? businessBookingChat(whatsappUrl(), locale, a.id, phone) : null;
                return (
                <article className="card" key={a.id}>
                  <h3>{pt ? a.service.namePt : a.service.nameEn}</h3>
                  <p>{whenFmt.format(a.startsAt)} · {t(a.status === 'PENDING' ? 'statusPending' : 'statusConfirmed')}</p>
                  {chat && <a className="btn ghost small" href={chat} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{t('confirmWhatsApp')}</a>}
                  <form action={cancelAppointmentAction}>
                    <input type="hidden" name="id" value={a.id} />
                    <button className="btn ghost small" type="submit">{t('cancel')}</button>
                  </form>
                </article>
                );
              })}
            </div>
            <p className="note">{t('cancelNote')}</p>
          </div>
        )}

        {bookingPaused && error !== 'paused' && <p className="error" role="status">{t('errors.paused')}</p>}

        {!bookingPaused && needsVerify && (
          <div className="card" style={{ marginTop: '2rem' }}>
            <h2 style={{ fontSize: '1.4rem' }}>{t('verifyTitle')}</h2>
            <p>{t('verifyText')}</p>
            <form action={resendVerificationAction}>
              <button className="btn small" type="submit">{t('resend')}</button>
            </form>
          </div>
        )}

        {!bookingPaused && !needsVerify && <>
        <h2 style={{ fontSize: '1.4rem', marginTop: '2.5rem' }}>{t('chooseService')}</h2>
        <div className="grid cols-3">
          {services.map((s) => (
            <article className="card" key={s.id} style={s.id === selected?.id ? { borderColor: 'var(--teal)', borderWidth: 2 } : undefined}>
              <h3>{pt ? s.namePt : s.nameEn}</h3>
              <p>{pt ? s.descriptionPt : s.descriptionEn}</p>
              {bookable(s) ? (
                <>
                  <p>{t('quote', { price: formatPrice(s.priceCents, locale)!, duration: s.durationMin })}</p>
                  <Link className="btn small ghost" href={{ pathname: '/booking', query: { service: s.slug } }}>
                    {s.id === selected?.id ? t('selected') : t('choose')}
                  </Link>
                </>
              ) : <p className="note">{t('unpriced')}</p>}
            </article>
          ))}
        </div>

        {selected && (
          <div style={{ marginTop: '2.5rem' }}>
            <h2 style={{ fontSize: '1.4rem' }}>{t('chooseTime')}</h2>
            <p className="note">{t('timezoneNote')}</p>
            {calendarDown && <p className="error" role="alert">{t('errors.calendarDown')}</p>}
            {!calendarDown && days.length === 0 && <p>{t('noSlots')}</p>}
            {days.length > 0 && (
              <form action={bookAppointmentAction} className="form">
                <input type="hidden" name="serviceId" value={selected.id} />
                <input type="hidden" name="quotedPrice" value={selected.priceCents!} />
                <input type="hidden" name="quotedDuration" value={selected.durationMin} />
                <input type="hidden" name="termsVersion" value={termsVersion()} />
                <input type="hidden" name="healthConsentVersion" value={healthConsentVersion()} />
                {days.map(({ day, slots }) => (
                  <fieldset key={day.toISOString()} style={{ border: 0, padding: 0, minWidth: 0 }}>
                    <legend style={{ fontSize: '1.05rem', fontWeight: 'bold', textTransform: 'capitalize' }}>{dayFmt.format(day)}</legend>
                    <div className="slots">
                      {slots.map((s) => (
                        <label className="slot check" key={s.toISOString()}>
                          <input type="radio" name="startsAt" value={s.toISOString()} required />
                          <span>{timeFmt.format(s)}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
                <BookingPhoneField />
                <p><strong>{t('quote', { price: formatPrice(selected.priceCents, locale)!, duration: selected.durationMin })}</strong></p>
                <label className="check">
                  <input type="checkbox" name="acceptTerms" required />
                  <span>{t.rich('acceptTerms', { link: (chunks) => <Link href="/terms" target="_blank" rel="noopener noreferrer">{chunks}</Link> })}</span>
                </label>
                <label className="check">
                  <input type="checkbox" name="acceptHealth" required />
                  <span>{t.rich('acceptHealth', { link: (chunks) => <Link href="/privacy" target="_blank" rel="noopener noreferrer">{chunks}</Link> })}</span>
                </label>
                <button className="btn" type="submit">{t(selected.priceCents! > 0 ? 'confirmPaid' : 'confirm')}</button>
              </form>
            )}
            <p className="note">{t('paymentNote')}</p>
          </div>
        )}
        </>}
      </div>
    </section>
  );
}
