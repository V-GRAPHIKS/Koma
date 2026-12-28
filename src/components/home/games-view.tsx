'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { LandingSearch } from '@/components/home/landing-search';
import { useI18n } from '@/components/providers/preferences-provider';
import { SiteFooter } from '@/components/shared/site-footer';
import { SiteHeader } from '@/components/shared/site-header';
import type { UnifiedMediaItem } from '@/types/media';

/** Holds the place of the games section until it exists. */
export function GamesView({
  searchRecommendations,
  headerNavSlot,
}: {
  searchRecommendations: UnifiedMediaItem[];
  headerNavSlot: ReactNode;
}) {
  const { t } = useI18n();

  return (
    <div className="relative flex min-h-screen w-full min-w-0 flex-1 flex-col overflow-x-clip bg-canvas text-ink">
      <SiteHeader
        section="games"
        search={<LandingSearch recommendations={searchRecommendations} />}
        navSlot={headerNavSlot}
      />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-5 py-24 text-center">
        <h1 className="text-balance font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
          {t.games.title}
        </h1>
        <p className="mt-4 text-pretty text-base leading-relaxed text-ink-secondary">
          {t.games.body}
        </p>
        <Link
          href="/livros"
          className="mt-8 inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover"
        >
          {t.games.back}
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
