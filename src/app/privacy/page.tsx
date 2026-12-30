import type { Metadata } from 'next';
import { LegalDocumentView } from '@/components/legal/legal-document-view';
import { dictionaries } from '@/lib/i18n/dictionaries';

export const metadata: Metadata = {
  title: dictionaries.pt.pageTitles.privacy,
  description:
    'Que dados o Koma guarda, para quê, durante quanto tempo, quem os recebe e como os podes ver, corrigir ou apagar.',
};

export default function PrivacyPage() {
  return <LegalDocumentView kind="privacy" />;
}
