'use client';

import { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { PHONE_COUNTRIES } from '@/lib/whatsapp-contact';

export default function BookingPhoneField() {
  const t = useTranslations('booking');
  const locale = useLocale();
  const [country, setCountry] = useState(locale === 'pt' ? 'BR' : 'IE');
  const names = new Intl.DisplayNames([locale === 'pt' ? 'pt-BR' : 'en-IE'], { type: 'region' });

  return (
    <fieldset style={{ border: 0, padding: 0, minWidth: 0 }}>
      <legend>{t('whatsAppContact')}</legend>
      <label>{t('phoneCountry')}
        <select name="phoneCountry" value={country} onChange={(event) => setCountry(event.target.value)} required>
          {PHONE_COUNTRIES.map((c) => <option key={c.id} value={c.id}>{names.of(c.id)} (+{c.prefix})</option>)}
          <option value="other">{t('otherCountry')}</option>
        </select>
      </label>
      {country === 'other' && <label>{t('countryCode')}
        <input name="otherCountryCode" inputMode="numeric" type="text" pattern="[1-9][0-9]{0,2}" maxLength={3} autoComplete="tel-country-code" required />
      </label>}
      <label>{t('phoneDigits')}
        <input name="phoneDigits" type="tel" inputMode="numeric" pattern="[0-9]{4,14}" maxLength={14} autoComplete="tel-national" required />
      </label>
      <p className="note">{t('phoneNote')}</p>
      <label className="check"><input type="checkbox" name="acceptWhatsApp" required /><span>{t('acceptWhatsApp')}</span></label>
    </fieldset>
  );
}
