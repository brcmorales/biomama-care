import { getTranslations, setRequestLocale } from 'next-intl/server';
import {
  addAvailabilityBlockAction, addAvailabilityRuleAction,
  deleteAvailabilityBlockAction, deleteAvailabilityRuleAction,
} from '@/actions/admin';
import { requireAdmin } from '@/lib/auth';
import { calendarConnected } from '@/lib/google-calendar';
import { db } from '@/lib/db';
import { TZ } from '@/lib/time';

export default async function AdminAvailability({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin(locale);
  const t = await getTranslations('admin.avail');
  const weekdays = t.raw('weekdays') as string[];

  const [rules, blocks] = await Promise.all([
    db.availabilityRule.findMany({ orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }] }),
    db.availabilityBlock.findMany({ where: { endsAt: { gte: new Date() } }, orderBy: { startsAt: 'asc' } }),
  ]);
  const fmt = new Intl.DateTimeFormat(locale === 'pt' ? 'pt-PT' : 'en-IE', { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ });

  return (
    <>
      <h1>{t('title')}</h1>
      <p className="lead">{t('intro')}</p>
      <p className="note">{calendarConnected() ? t('calendarOn') : t('calendarOff')}</p>

      <h2 style={{ marginTop: '2rem', fontSize: '1.5rem' }}>{t('rulesTitle')}</h2>
      {rules.length === 0 && <p>{t('noRules')}</p>}
      <ul className="plainlist">
        {rules.map((r) => (
          <li key={r.id} className="card rowcard">
            <span><strong>{weekdays[r.weekday]}</strong> · {r.startTime}–{r.endTime}</span>
            <form action={deleteAvailabilityRuleAction}>
              <input type="hidden" name="id" value={r.id} />
              <button className="btn ghost small" type="submit">{t('remove')}</button>
            </form>
          </li>
        ))}
      </ul>
      <form action={addAvailabilityRuleAction} className="card form" style={{ marginTop: '1rem' }}>
        <div className="grid cols-3">
          <div className="field"><label htmlFor="weekday">{t('weekday')}</label>
            <select id="weekday" name="weekday" defaultValue="0">
              {weekdays.map((w, i) => <option key={w} value={i}>{w}</option>)}
            </select></div>
          <div className="field"><label htmlFor="startTime">{t('from')}</label>
            <input id="startTime" name="startTime" type="time" defaultValue="09:00" required /></div>
          <div className="field"><label htmlFor="endTime">{t('to')}</label>
            <input id="endTime" name="endTime" type="time" defaultValue="17:00" required /></div>
        </div>
        <button className="btn small" type="submit">{t('addRule')}</button>
      </form>

      <h2 style={{ marginTop: '2.5rem', fontSize: '1.5rem' }}>{t('blocksTitle')}</h2>
      <p>{t('blocksIntro')}</p>
      {blocks.length === 0 && <p>{t('noBlocks')}</p>}
      <ul className="plainlist">
        {blocks.map((b) => (
          <li key={b.id} className="card rowcard">
            <span>{fmt.format(b.startsAt)} → {fmt.format(b.endsAt)}{b.reason ? ` · ${b.reason}` : ''}</span>
            <form action={deleteAvailabilityBlockAction}>
              <input type="hidden" name="id" value={b.id} />
              <button className="btn ghost small" type="submit">{t('remove')}</button>
            </form>
          </li>
        ))}
      </ul>
      <form action={addAvailabilityBlockAction} className="card form" style={{ marginTop: '1rem' }}>
        <div className="grid cols-3">
          <div className="field"><label htmlFor="startsAt">{t('blockStart')}</label>
            <input id="startsAt" name="startsAt" type="datetime-local" required /></div>
          <div className="field"><label htmlFor="endsAt">{t('blockEnd')}</label>
            <input id="endsAt" name="endsAt" type="datetime-local" required /></div>
          <div className="field"><label htmlFor="reason">{t('reason')}</label>
            <input id="reason" name="reason" type="text" maxLength={120} /></div>
        </div>
        <button className="btn small" type="submit">{t('addBlock')}</button>
      </form>
    </>
  );
}
