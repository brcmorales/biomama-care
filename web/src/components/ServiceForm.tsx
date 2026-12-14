'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { updateServiceAction, type AdminFormState } from '@/actions/admin';

type Props = {
  service: {
    id: string; slug: string; nameEn: string; namePt: string; descriptionEn: string; descriptionPt: string;
    durationMin: number; priceCents: number | null; isActive: boolean;
  };
};

export default function ServiceForm({ service: s }: Props) {
  const t = useTranslations('admin.form');
  const [state, action, pending] = useActionState<AdminFormState, FormData>(updateServiceAction, {});
  const price = s.priceCents == null ? '' : (s.priceCents / 100).toFixed(2);

  return (
    <form action={action} className="card form" style={{ marginBottom: '1.5rem' }}>
      <input type="hidden" name="id" value={s.id} />
      <h2 style={{ fontSize: '1.3rem' }}>{s.nameEn}</h2>
      <div className="grid cols-2">
        <div className="field"><label htmlFor={`ne-${s.id}`}>{t('nameEn')}</label>
          <input id={`ne-${s.id}`} name="nameEn" type="text" defaultValue={s.nameEn} required maxLength={120} /></div>
        <div className="field"><label htmlFor={`np-${s.id}`}>{t('namePt')}</label>
          <input id={`np-${s.id}`} name="namePt" type="text" defaultValue={s.namePt} required maxLength={120} /></div>
        <div className="field"><label htmlFor={`de-${s.id}`}>{t('descEn')}</label>
          <textarea id={`de-${s.id}`} name="descriptionEn" defaultValue={s.descriptionEn} required maxLength={600} rows={3} /></div>
        <div className="field"><label htmlFor={`dp-${s.id}`}>{t('descPt')}</label>
          <textarea id={`dp-${s.id}`} name="descriptionPt" defaultValue={s.descriptionPt} required maxLength={600} rows={3} /></div>
        <div className="field"><label htmlFor={`du-${s.id}`}>{t('duration')}</label>
          <input id={`du-${s.id}`} name="durationMin" type="number" min={5} max={480} defaultValue={s.durationMin} required /></div>
        <div className="field"><label htmlFor={`pr-${s.id}`}>{t('price')}</label>
          <input id={`pr-${s.id}`} name="price" type="text" inputMode="decimal" defaultValue={price} placeholder="65.00" />
          <p className="hint">{t('priceHint')}</p></div>
      </div>
      <label className="check"><input type="checkbox" name="isActive" defaultChecked={s.isActive} /><span>{t('active')}</span></label>
      {state.error && <p className="error" role="alert">{t(`errors.${state.error}`)}</p>}
      {state.ok && <p className="okmsg" role="status">{t('saved')}</p>}
      <button className="btn small" type="submit" disabled={pending}>{t('save')}</button>
    </form>
  );
}
