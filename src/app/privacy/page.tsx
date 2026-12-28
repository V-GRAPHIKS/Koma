import type { Metadata } from 'next';
import { LegalDocumentView } from '@/components/legal/legal-document-view';
import { dictionaries } from '@/lib/i18n/dictionaries';

export const metadata: Metadata = {
  title: dictionaries.pt.pageTitles.privacy,
  description:
    'Como o Koma protege as tuas credenciais, garante a privacidade absoluta do teu email e assegura a portabilidade e eliminação dos teus dados.',
};

export default function PrivacyPage() {
  return <LegalDocumentView kind="privacy" />;
}
