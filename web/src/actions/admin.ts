'use server';

import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/db';

export type AdminFormState = { ok?: boolean; error?: 'validation' | 'price' };

// "65", "65.5", "65,50" -> cents. Empty -> null (price on request). Anything else -> 'invalid'.
function parsePrice(raw: FormDataEntryValue | null): number | null | 'invalid' {
  if (typeof raw !== 'string') return 'invalid';
  const v = raw.trim().replace(',', '.');
  if (v === '') return null;
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(v)) return 'invalid';
  return Math.round(parseFloat(v) * 100);
}

const serviceSchema = z.object({
  id: z.string().uuid(),
  nameEn: z.string().trim().min(2).max(120),
  namePt: z.string().trim().min(2).max(120),
  descriptionEn: z.string().trim().min(2).max(600),
  descriptionPt: z.string().trim().min(2).max(600),
  durationMin: z.coerce.number().int().min(5).max(480),
});

export async function updateServiceAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  // Authorisation is re-checked here: server actions are public HTTP endpoints.
  const admin = await requireAdmin(await getLocale());

  const parsed = serviceSchema.safeParse({
    id: formData.get('id'),
    nameEn: formData.get('nameEn'),
    namePt: formData.get('namePt'),
    descriptionEn: formData.get('descriptionEn'),
    descriptionPt: formData.get('descriptionPt'),
    durationMin: formData.get('durationMin'),
  });
  if (!parsed.success) return { error: 'validation' };

  const priceCents = parsePrice(formData.get('price'));
  if (priceCents === 'invalid') return { error: 'price' };
  const isActive = formData.get('isActive') === 'on';
  const { id, ...fields } = parsed.data;

  const current = await db.service.findUnique({ where: { id } });
  if (!current) return { error: 'validation' };

  await db.$transaction([
    db.service.update({ where: { id }, data: { ...fields, priceCents, isActive } }),
    ...(current.priceCents !== priceCents
      ? [db.servicePriceHistory.create({ data: { serviceId: id, oldPriceCents: current.priceCents, newPriceCents: priceCents, changedBy: admin.id } })]
      : []),
    db.auditLog.create({ data: { actorId: admin.id, action: 'service.update', entity: 'Service', entityId: id } }),
  ]);

  return { ok: true };
}
