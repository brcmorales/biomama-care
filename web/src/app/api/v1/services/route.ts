import { ok } from '@/lib/api';
import { listServices } from '@/lib/services';

export const dynamic = 'force-dynamic';

// Public: the same active services and prices the website shows. priceCents null = "price on request".
export async function GET() {
  const rows = await listServices({ onlyActive: true });
  return ok({
    services: rows.map((s) => ({
      id: s.id,
      slug: s.slug,
      nameEn: s.nameEn,
      namePt: s.namePt,
      descriptionEn: s.descriptionEn,
      descriptionPt: s.descriptionPt,
      category: s.category,
      durationMin: s.durationMin,
      locationType: s.locationType,
      priceCents: s.priceCents,
    })),
  });
}
