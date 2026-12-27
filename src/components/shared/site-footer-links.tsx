'use client';

import Link from 'next/link';
import { useI18n } from '@/components/providers/preferences-provider';

/** Privacy, terms and support, the same on every page. */
export function SiteFooterLinks({ className = '' }: { className?: string }) {
  const { t } = useI18n();
  const links = [
    { href: '/privacy', label: t.landing.footer.privacyLink },
    { href: '/terms', label: t.landing.footer.termsLink },
    { href: '/support', label: t.landing.footer.supportLink },
  ];

  return (
    <ul className={`flex flex-wrap items-center gap-x-5 ${className}`}>
      {links.map((link) => (
        <li key={link.href}>
          <Link
            href={link.href}
            className="inline-flex h-11 items-center rounded-lg text-sm text-ink-secondary transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
          >
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
