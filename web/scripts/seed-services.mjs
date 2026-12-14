// Inserts the 6 starter services (texts from messages/*.json). Safe to re-run:
// existing services are never overwritten, so the admin's edits are kept.
// Run: npm run db:seed
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');
const read = (l) => JSON.parse(readFileSync(new URL(`../messages/${l}.json`, import.meta.url), 'utf8')).services.items;
const en = read('en');
const pt = read('pt');

const base = [
  ['prenatal', 'PREGNANCY', 60, 'ONLINE'],
  ['postpartum', 'NEWBORN', 90, 'HOME'],
  ['clinic', 'NEWBORN', 60, 'CLINIC'],
  ['followup', 'ONLINE', 30, 'ONLINE'],
  ['pumping', 'ONLINE', 45, 'ONLINE'],
  ['package', 'PACKAGE', 60, 'CLINIC'],
];

const db = new PrismaClient();
try {
  const result = await db.service.createMany({
    skipDuplicates: true,
    data: base.map(([slug, category, durationMin, locationType]) => ({
      slug, category, durationMin, locationType,
      nameEn: en[slug].name, namePt: pt[slug].name,
      descriptionEn: en[slug].desc, descriptionPt: pt[slug].desc,
      priceCents: null, // prices are set later in the admin panel
    })),
  });
  console.log(`Services created: ${result.count} (existing ones were left untouched).`);
} finally {
  await db.$disconnect();
}
