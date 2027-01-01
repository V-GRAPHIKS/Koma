'use client';

import Link from 'next/link';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import {
  HERO_BATCH_SIZE,
  HeroStage,
  type HeroSlide,
} from '@/components/home/hero-stage';
import { FilmRow } from '@/components/home/film-row';
import { FinalCta } from '@/components/home/final-cta';
import { HowItWorks } from '@/components/home/how-it-works';
import { FilmStage } from '@/components/library/film-stage';
import { useI18n } from '@/components/providers/preferences-provider';
import { SiteFooter } from '@/components/shared/site-footer';
import { SiteHeader } from '@/components/shared/site-header';
import { LandingSearch } from '@/components/home/landing-search';
import { SKIP_TARGET } from '@/components/shared/skip-target';
import type { SiteSection, UnifiedMediaItem } from '@/types/media';
import { getFilmCoverId } from '@/lib/media/film-cover';
import type { FilmRows } from '@/lib/showcase/film-rows';
import type {
  HeroShowcaseItem,
  ShowcaseMediaId,
  ShowcaseMediaMap,
} from '@/lib/showcase/showcase-media';

interface SessionUsernameProps {
  username: string | null;
}

const HERO_BATCH_STORAGE_KEY = 'koma-hero-batch-idx';
const FILM_ROWS = ['recent', 'movies', 'tv', 'anime'] as const;

/** The same title can be in two rows: only the case that was taken is out. */
interface OpenedFilm {
  media: UnifiedMediaItem;
  row: (typeof FILM_ROWS)[number];
}

export function LandingHeroActions({
  username,
  isPrivate = false,
  section = 'entertainment',
}: SessionUsernameProps & { isPrivate?: boolean; section?: SiteSection }) {
  const { t } = useI18n();

  if (username) {
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <Link
          href={
            section === 'entertainment'
              ? '/library'
              : `/library?section=${section}`
          }
          className="group inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold leading-none whitespace-nowrap text-accent-ink transition duration-200 hover:bg-accent-hover active:scale-[0.985] sm:px-6 dark:bg-accent dark:text-[#FFFFFA] dark:hover:bg-accent-hover"
        >
          <span>{t.landing.ctaPrimaryAuth}</span>
          <span
            aria-hidden="true"
            className="transition-transform duration-200 group-hover:translate-x-0.5"
          >
            →
          </span>
        </Link>
        <Link
          href={`/u/${username}`}
          className="inline-flex h-11 max-w-full min-w-0 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium leading-none text-ink shadow-xs transition duration-200 hover:border-accent-bright/70 hover:bg-elevated active:scale-[0.985] sm:px-5 dark:border-white/20 dark:bg-[#101014]/82 dark:text-[#FFFFFA] dark:backdrop-blur-xl dark:hover:border-accent-bright/60 dark:hover:bg-[#232530]/85"
        >
          <span className="truncate">
            {isPrivate
              ? t.landing.ctaSecondaryAuthPrivatePrefix
              : t.landing.ctaSecondaryAuthPrefix}{' '}
            (@{username})
          </span>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link
        href="/register"
        className="group inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-6 text-sm font-semibold leading-none whitespace-nowrap text-accent-ink transition duration-200 hover:bg-accent-hover active:scale-[0.985] dark:bg-accent dark:text-[#FFFFFA] dark:hover:bg-accent-hover"
      >
        <span>{t.landing.ctaPrimaryGuest}</span>
        <span
          aria-hidden="true"
          className="transition-transform duration-200 group-hover:translate-x-0.5"
        >
          →
        </span>
      </Link>
      <Link
        href="/login"
        className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-5 text-sm font-medium leading-none whitespace-nowrap text-ink shadow-xs transition duration-200 hover:border-accent-bright/70 hover:bg-elevated active:scale-[0.985] dark:border-white/20 dark:bg-[#101014]/82 dark:text-[#FFFFFA] dark:backdrop-blur-xl dark:hover:border-accent-bright/60 dark:hover:bg-[#232530]/85"
      >
        {t.landing.ctaSecondaryGuest}
      </Link>
    </div>
  );
}

const FORMAT_DOT_CLASSES: Record<'movie' | 'tv' | 'anime', string> = {
  movie: 'bg-format-movie',
  tv: 'bg-format-tv',
  anime: 'bg-format-anime',
};

const HERO_SLIDE_MEDIA_IDS: Record<
  'dune' | 'severance' | 'frieren',
  ShowcaseMediaId
> = {
  dune: 'dune-2',
  severance: 'severance',
  frieren: 'frieren',
};

interface LandingViewProps {
  showcaseMedia?: ShowcaseMediaMap;
  heroPool?: HeroShowcaseItem[];
  filmRows: FilmRows;
  searchRecommendations?: UnifiedMediaItem[];
  headerNavSlot: ReactNode;
  heroCtaSlot: ReactNode;
  finalCtaSlot: ReactNode;
}

const FORMAT_FALLBACK_VISUAL: Record<
  'movie' | 'tv' | 'anime',
  { backdropId: 'dune' | 'severance' | 'frieren'; visualKey: ShowcaseMediaId }
> = {
  movie: { backdropId: 'dune', visualKey: 'dune-2' },
  tv: { backdropId: 'severance', visualKey: 'severance' },
  anime: { backdropId: 'frieren', visualKey: 'frieren' },
};

export function LandingView({
  showcaseMedia,
  heroPool,
  filmRows,
  searchRecommendations,
  headerNavSlot,
  heroCtaSlot,
  finalCtaSlot,
}: LandingViewProps) {
  const { locale, t } = useI18n();
  const [opened, setOpened] = useState<OpenedFilm | null>(null);
  const close = useCallback(() => setOpened(null), []);

  const ctaPosterUrls = useMemo(
    () =>
      (heroPool ?? []).flatMap(({ posterUrl }) =>
        posterUrl ? [posterUrl] : [],
      ),
    [heroPool],
  );

  const heroSlides = useMemo((): HeroSlide[] => {
    if (heroPool && heroPool.length >= HERO_BATCH_SIZE) {
      return heroPool.map((item) => ({
        id: item.id,
        ...FORMAT_FALLBACK_VISUAL[item.formatKey],
        title: locale === 'pt' ? (item.titlePt ?? item.title) : item.title,
        meta: `${t.common.formats[item.formatKey]} · ${item.year}`,
        dotClass: FORMAT_DOT_CLASSES[item.formatKey],
        score: item.score,
        synopsis:
          locale === 'pt' ? (item.synopsisPt ?? item.synopsis) : item.synopsis,
        posterUrl: item.posterUrl,
        backdropUrl: item.backdropUrl,
      }));
    }

    return t.landing.heroShowcase.slides.map((slide) => {
      const mediaId = HERO_SLIDE_MEDIA_IDS[slide.id];
      const artwork = showcaseMedia?.[mediaId];
      return {
        id: slide.id,
        backdropId: slide.id,
        visualKey: mediaId,
        title: slide.title,
        meta: `${t.common.formats[slide.formatKey]} · ${slide.year}`,
        dotClass: FORMAT_DOT_CLASSES[slide.formatKey],
        score: slide.score,
        synopsis: slide.synopsis,
        posterUrl: artwork?.posterUrl ?? null,
        backdropUrl: artwork?.backdropUrl ?? null,
      };
    });
  }, [heroPool, locale, showcaseMedia, t]);

  return (
    <div className="relative flex min-h-screen w-full min-w-0 flex-1 flex-col overflow-x-clip bg-canvas text-ink">
      <SiteHeader
        section="entertainment"
        search={<LandingSearch recommendations={searchRecommendations} />}
        navSlot={headerNavSlot}
      />

      <main
        {...SKIP_TARGET}
        className="relative flex min-w-0 flex-1 flex-col scroll-mt-16 outline-none"
      >
        <HeroStage
          slides={heroSlides}
          storageKey={HERO_BATCH_STORAGE_KEY}
          copy={t.landing}
          ctaSlot={heroCtaSlot}
        />

        <div className="mx-auto w-full max-w-[1800px] px-2.5 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10">
          {FILM_ROWS.map((row) => (
            <FilmRow
              key={row}
              title={t.landing.rows[row].title}
              subtitle={t.landing.rows[row].subtitle}
              items={filmRows[row]}
              openId={opened?.row === row ? getFilmCoverId(opened.media) : null}
              onOpen={(media) => setOpened({ media, row })}
            />
          ))}
        </div>

        <HowItWorks
          section="entertainment"
          subtitle={t.landing.pillarsSection.subtitle}
          items={t.landing.pillarsSection.items}
          examples={{
            query: t.landing.pillarsSection.bento.searchQuery,
            search: {
              title: 'Sousou no Frieren',
              year: 2023,
              posterUrl: showcaseMedia?.frieren?.posterUrl,
            },
            progress: {
              title: 'Severance',
              year: 2022,
              posterUrl: showcaseMedia?.severance?.posterUrl,
            },
            chat: {
              message: t.landing.pillarsSection.bento.chatMessage,
              reply: t.landing.pillarsSection.bento.chatReply,
            },
          }}
        />

        <FinalCta posterUrls={ctaPosterUrls} actionsSlot={finalCtaSlot} />
      </main>

      <SiteFooter />

      {opened ? (
        <FilmStage
          key={getFilmCoverId(opened.media)}
          media={opened.media}
          onClosed={close}
        />
      ) : null}
    </div>
  );
}
