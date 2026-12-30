'use client';

import { useI18n } from '@/components/providers/preferences-provider';
import { KomaLogo } from '@/components/shared/koma-logo';
import { SiteFooterLinks } from '@/components/shared/site-footer-links';

export function SiteFooter() {
  const { t } = useI18n();

  return (
    <footer className="border-t border-line bg-surface/50 py-8">
      <div className="mx-auto w-full max-w-[1920px] space-y-4 px-4 text-sm text-ink-muted sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <KomaLogo variant="full" size="sm" />
          <SiteFooterLinks />
        </div>
        <div className="flex flex-col gap-2 border-t border-line pt-4 lg:flex-row lg:justify-between lg:gap-8">
          <p className="max-w-prose leading-relaxed">
            {t.landing.footer.attribution} {t.books.footerCredit}{' '}
            {t.games.footerCredit}
          </p>
          <p className="shrink-0">{t.landing.footer.copyright}</p>
        </div>
      </div>
    </footer>
  );
}
