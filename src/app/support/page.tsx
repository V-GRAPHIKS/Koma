import type { Metadata } from 'next';
import { SupportView } from '@/components/support/support-view';
import { dictionaries } from '@/lib/i18n/dictionaries';

export const metadata: Metadata = {
  title: dictionaries.pt.pageTitles.support,
  description: 'Ajuda com a tua conta Koma, dúvidas e problemas.',
};

export default function SupportPage() {
  return <SupportView />;
}
