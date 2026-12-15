import LegalDoc, { legalMetadata } from '@/components/LegalDoc';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return legalMetadata((await params).locale, 'privacy');
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  return <LegalDoc doc="privacy" locale={(await params).locale} />;
}
