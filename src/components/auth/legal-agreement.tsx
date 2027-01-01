'use client';

import Link from 'next/link';
import { useI18n } from '@/components/providers/preferences-provider';

const LINK_CLASSES =
  'font-medium text-ink-secondary underline decoration-line-strong underline-offset-2 transition hover:text-ink';

export function LegalAgreement() {
  const { t } = useI18n();
  const copy = t.auth.legal;

  return (
    <p className="text-center text-sm leading-relaxed text-ink-muted">
      {copy.agreementPrefix}{' '}
      <Link href="/terms" className={LINK_CLASSES}>
        {copy.termsLink}
      </Link>{' '}
      {copy.agreementConjunction}{' '}
      <Link href="/privacy" className={LINK_CLASSES}>
        {copy.privacyLink}
      </Link>{' '}
      {copy.agreementSuffix}
    </p>
  );
}
