'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { KomaLogo } from '@/components/shared/koma-logo';
import { LocaleControls } from '@/components/shared/locale-controls';
import { SectionTabs, type SiteSection } from '@/components/shared/section-tabs';
import { SkipLink } from '@/components/shared/skip-link';

/** Header of the public pages, with the section tabs right below it. */
export function SiteHeader({
  section,
  search,
  navSlot,
}: {
  section: SiteSection;
  search: ReactNode;
  navSlot: ReactNode;
}) {
  return (
    <>
      <SkipLink />
      <header className="velvet-glass sticky top-0 z-30 border-b">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-accent-bright/45 to-transparent"
        />
        <div className="mx-auto flex w-full max-w-[1920px] flex-wrap items-center justify-between gap-x-1 px-2.5 sm:gap-x-3 sm:px-6 md:flex-nowrap lg:px-10">
          <div className="flex h-16 min-w-0 items-center gap-3 md:shrink-0">
            <Link
              href="/"
              aria-label="Koma"
              onNavigate={(event) => {
                // Already on "/": Link would keep the scroll position.
                if (section === 'entertainment') {
                  event.preventDefault();
                  window.scrollTo({ top: 0 });
                }
              }}
              className="group inline-flex h-9 shrink-0 items-center"
            >
              <span className="inline-flex min-[400px]:hidden">
                <KomaLogo variant="mark" size="sm" />
              </span>
              <span className="hidden min-[400px]:inline-flex sm:hidden">
                <KomaLogo variant="full" size="sm" />
              </span>
              <span className="hidden sm:inline-flex">
                <KomaLogo variant="full" size="md" />
              </span>
            </Link>
          </div>

          {/* Own row on phones, centred between logo and actions from md up */}
          <div className="order-last mb-2.5 w-full md:order-none md:mx-auto md:mb-0 md:min-w-0 md:max-w-xl md:flex-1">
            {search}
          </div>

          <div className="flex h-16 shrink-0 items-center gap-1 sm:gap-2.5">
            <LocaleControls />
            {navSlot}
          </div>
        </div>
      </header>
      <SectionTabs active={section} />
    </>
  );
}
