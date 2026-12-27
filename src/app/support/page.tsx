import type { Metadata } from 'next';
import { SupportView } from '@/components/support/support-view';

export const metadata: Metadata = {
  title: 'Suporte — Koma',
  description: 'Ajuda com a tua conta Koma, dúvidas e problemas.',
};

export default function SupportPage() {
  return <SupportView />;
}
