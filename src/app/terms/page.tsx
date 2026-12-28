import type { Metadata } from 'next';
import { LegalDocumentView } from '@/components/legal/legal-document-view';
import { dictionaries } from '@/lib/i18n/dictionaries';

export const metadata: Metadata = {
  title: dictionaries.pt.pageTitles.terms,
  description:
    'Termos de utilização, propriedade de críticas e listas, e atribuição oficial de metadados TMDB e AniList no Koma.',
};

export default function TermsPage() {
  return <LegalDocumentView kind="terms" />;
}
