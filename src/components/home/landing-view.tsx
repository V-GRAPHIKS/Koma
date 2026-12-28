'use client';

import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { CatalogCardDetails } from '@/components/home/catalog-card-details';
import {
  HERO_BATCH_SIZE,
  HeroStage,
  type HeroSlide,
} from '@/components/home/hero-stage';
import { HowItWorks } from '@/components/home/how-it-works';
import { LandingDetailsDialog } from '@/components/home/landing-details-dialog';
import {
  CATALOG_CARD_VISUALS,
  PosterArtworkSvg,
} from '@/components/home/poster-artwork';
import { useReloadRotation } from '@/components/home/use-reload-rotation';
import { useI18n } from '@/components/providers/preferences-provider';
import {
  CINEMA_EASE,
  CinemaReveal,
  SlidingTabPill,
} from '@/components/shared/motion-primitives';
import { SiteFooter } from '@/components/shared/site-footer';
import { SiteHeader } from '@/components/shared/site-header';
import { LandingSearch } from '@/components/home/landing-search';
import type { SiteSection, UnifiedMediaItem } from '@/types/media';
import type {
  HeroShowcaseItem,
  ShowcaseMediaId,
  ShowcaseMediaMap,
} from '@/lib/showcase/showcase-media';
import { toShowcaseMediaItem } from '@/lib/showcase/showcase-sources';

interface SessionUsernameProps {
  username: string | null;
}

type FormatFilterKey = 'all' | 'movie' | 'tv' | 'anime';

const HERO_BATCH_STORAGE_KEY = 'koma-hero-batch-idx';
const CATALOG_SET_SIZE = 7;
/** Below `xl` the grid has 2, 3 or 6 columns: 6 covers leave no gap. */
const CATALOG_SET_SIZE_NARROW = 6;
const CATALOG_WIDE_QUERY = '(min-width: 1280px)';
const CATALOG_SLIDE_PX = 72;
const CATALOG_SET_STORAGE_KEY = 'koma-catalog-set-idx';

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
          className="group inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold leading-none whitespace-nowrap text-accent-ink transition duration-200 hover:bg-accent-hover active:scale-[0.985] sm:px-6 dark:bg-[#912F40] dark:text-[#FFFFFA] dark:hover:bg-[#A9394C]"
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
          className="inline-flex h-11 max-w-full min-w-0 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium leading-none text-ink shadow-xs transition duration-200 hover:border-accent-bright/70 hover:bg-elevated active:scale-[0.985] sm:px-5 dark:border-white/20 dark:bg-[#101014]/82 dark:text-[#FFFFFA] dark:backdrop-blur-xl dark:hover:border-[#DF5B72]/60 dark:hover:bg-[#232530]/85"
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
        className="group inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-6 text-sm font-semibold leading-none whitespace-nowrap text-accent-ink transition duration-200 hover:bg-accent-hover active:scale-[0.985] dark:bg-[#912F40] dark:text-[#FFFFFA] dark:hover:bg-[#A9394C]"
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
        className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-5 text-sm font-medium leading-none whitespace-nowrap text-ink shadow-xs transition duration-200 hover:border-accent-bright/70 hover:bg-elevated active:scale-[0.985] dark:border-white/20 dark:bg-[#101014]/82 dark:text-[#FFFFFA] dark:backdrop-blur-xl dark:hover:border-[#DF5B72]/60 dark:hover:bg-[#232530]/85"
      >
        {t.landing.ctaSecondaryGuest}
      </Link>
    </div>
  );
}

export function LandingFinalActions({ username }: SessionUsernameProps) {
  const { t } = useI18n();

  if (username) {
    return (
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/library"
          className="group inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-7 text-sm font-semibold leading-none whitespace-nowrap text-accent-ink transition duration-200 hover:bg-accent-hover active:scale-[0.985]"
        >
          <span>{t.landing.finalCta.primaryAuth}</span>
          <span
            aria-hidden="true"
            className="transition-transform duration-200 group-hover:translate-x-0.5"
          >
            →
          </span>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <Link
        href="/register"
        className="group inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-7 text-sm font-semibold leading-none whitespace-nowrap text-accent-ink transition duration-200 hover:bg-accent-hover active:scale-[0.985]"
      >
        <span>{t.landing.finalCta.primaryGuest}</span>
        <span
          aria-hidden="true"
          className="transition-transform duration-200 group-hover:translate-x-0.5"
        >
          →
        </span>
      </Link>
      <Link
        href="/login"
        className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-6 text-sm font-medium leading-none whitespace-nowrap text-ink shadow-xs transition duration-200 hover:border-accent-bright/60 hover:bg-elevated active:scale-[0.985] dark:bg-canvas/80"
      >
        {t.landing.finalCta.secondaryGuest}
      </Link>
    </div>
  );
}

const FORMAT_BADGE_OVERLAY: Record<'movie' | 'tv' | 'anime', string> = {
  movie: 'border-[#DF5B72]/45 text-[#F69AA9]',
  tv: 'border-[#5896F0]/45 text-[#9CD3F8]',
  anime: 'border-[#C084FC]/45 text-[#DFB8FE]',
};

const FORMAT_DOT_CLASSES: Record<'movie' | 'tv' | 'anime', string> = {
  movie: 'bg-format-movie',
  tv: 'bg-format-tv',
  anime: 'bg-format-anime',
};

const STATUS_DOT_CLASSES: Record<'completed' | 'watching' | 'planned', string> =
  {
    completed: 'bg-status-completed',
    watching: 'bg-status-watching',
    planned: 'bg-status-planned',
  };

const HERO_SLIDE_MEDIA_IDS: Record<
  'dune' | 'severance' | 'frieren',
  ShowcaseMediaId
> = {
  dune: 'dune-2',
  severance: 'severance',
  frieren: 'frieren',
};

/** Three rows on the widest screens. */
const CTA_POSTER_TILES = 48;

interface LandingViewProps {
  showcaseMedia?: ShowcaseMediaMap;
  heroPool?: HeroShowcaseItem[];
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

function getCatalogProgressPct(progress: string): number {
  const [done, total] = progress
    .split('/')
    .map((part) => Number.parseInt(part, 10));
  return total > 0 ? Math.round((done / total) * 100) : 0;
}

function subscribeToCatalogWidth(onChange: () => void): () => void {
  const query = window.matchMedia(CATALOG_WIDE_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

const CATALOG_SLIDE_VARIANTS = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction * CATALOG_SLIDE_PX,
  }),
  center: { opacity: 1, x: 0 },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction * -CATALOG_SLIDE_PX,
  }),
};

function CatalogArrow({
  direction,
  label,
  disabled,
  onClick,
  className,
}: {
  direction: 'prev' | 'next';
  label: string;
  disabled: boolean;
  onClick: () => void;
  className: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line-strong bg-elevated text-ink shadow-xs transition hover:border-accent-bright hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright active:scale-95 disabled:pointer-events-none disabled:opacity-30 ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        className="h-5 w-5"
      >
        <path
          d={
            direction === 'prev'
              ? 'M12.5 5.5L8 10l4.5 4.5'
              : 'M7.5 5.5L12 10l-4.5 4.5'
          }
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

/** A tilted wall of covers, dark in the middle so the text stays readable. */
function PosterWallBackdrop({ posterUrls }: { posterUrls: readonly string[] }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-r from-[#702632] via-[#15161B] to-[#702632]"
    >
      {posterUrls.length > 0 ? (
        <div className="absolute left-1/2 top-1/2 grid w-[112%] -translate-x-1/2 -translate-y-1/2 -rotate-4 grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-3">
          {Array.from({ length: CTA_POSTER_TILES }, (_, index) => (
            <div
              key={index}
              className="relative aspect-[2/3] overflow-hidden rounded-lg bg-elevated"
            >
              <Image
                src={posterUrls[index % posterUrls.length]}
                alt=""
                fill
                sizes="160px"
                className="object-cover"
              />
            </div>
          ))}
        </div>
      ) : null}
      <div className="absolute inset-0 bg-[#702632]/35 mix-blend-multiply" />
      <div className="absolute inset-0 bg-[#080705]/80 sm:bg-transparent sm:bg-gradient-to-r sm:from-[#080705]/45 sm:via-[#080705]/95 sm:to-[#080705]/45" />
    </div>
  );
}

export function LandingView({
  showcaseMedia,
  heroPool,
  searchRecommendations,
  headerNavSlot,
  heroCtaSlot,
  finalCtaSlot,
}: LandingViewProps) {
  const { locale, t } = useI18n();
  const [catalogFormat, setCatalogFormat] = useState<FormatFilterKey>('all');
  const [openedItem, setOpenedItem] = useState<UnifiedMediaItem | null>(null);
  const catalogSetIndex = useReloadRotation(
    CATALOG_SET_STORAGE_KEY,
    Math.ceil(t.landing.catalogSection.items.length / CATALOG_SET_SIZE),
  );
  // Null until an arrow or a tab is used: the reload rotation picks the start.
  const [catalogOffset, setCatalogOffset] = useState<number | null>(null);
  const [catalogDirection, setCatalogDirection] = useState(0);
  const isCatalogWide = useSyncExternalStore(
    subscribeToCatalogWidth,
    () => window.matchMedia(CATALOG_WIDE_QUERY).matches,
    () => true,
  );
  const [failedImages, setFailedImages] = useState<Set<string>>(
    () => new Set(),
  );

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
        title: item.title,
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

  const markImageFailed = (imageKey: string) => {
    setFailedImages((prev) => {
      if (prev.has(imageKey)) {
        return prev;
      }
      const next = new Set(prev);
      next.add(imageKey);
      return next;
    });
  };

  const catalogTabs: { key: FormatFilterKey; label: string }[] = [
    { key: 'all', label: t.common.formats.allShort },
    { key: 'movie', label: t.common.formats.movies },
    { key: 'tv', label: t.common.formats.tvPlural },
    { key: 'anime', label: t.common.formats.anime },
  ];

  const catalogPool =
    catalogFormat === 'all'
      ? t.landing.catalogSection.items
      : t.landing.catalogSection.items.filter(
          (item) => item.formatKey === catalogFormat,
        );
  const catalogPageSize = Math.min(
    isCatalogWide ? CATALOG_SET_SIZE : CATALOG_SET_SIZE_NARROW,
    catalogPool.length,
  );
  const catalogStart = catalogOffset ?? catalogSetIndex * CATALOG_SET_SIZE;
  const canStepCatalog = catalogPool.length > catalogPageSize;
  // Wraps around the pool, so the row is always full.
  const visibleCatalogItems = Array.from(
    { length: catalogPageSize },
    (_, index) => catalogPool[(catalogStart + index) % catalogPool.length],
  );

  // One cover at a time: the row shifts and a new one enters by the arrow.
  const stepCatalog = (direction: 1 | -1) => {
    setCatalogDirection(direction);
    setCatalogOffset(
      (catalogStart + direction + catalogPool.length) % catalogPool.length,
    );
  };

  const selectCatalogFormat = (format: FormatFilterKey) => {
    setCatalogDirection(0);
    setCatalogOffset(0);
    setCatalogFormat(format);
  };

  return (
    <div className="relative flex min-h-screen w-full min-w-0 flex-1 flex-col overflow-x-clip bg-canvas text-ink">
      <SiteHeader
        section="entertainment"
        search={<LandingSearch recommendations={searchRecommendations} />}
        navSlot={headerNavSlot}
      />

      <main className="relative flex min-w-0 flex-1 flex-col">
        <HeroStage
          slides={heroSlides}
          storageKey={HERO_BATCH_STORAGE_KEY}
          copy={t.landing}
          ctaSlot={heroCtaSlot}
        />

        {/* Unified Catalog Grid */}
        <section className="mx-auto w-full max-w-[1920px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
          <div className="min-w-0 space-y-6">
            <CinemaReveal className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1.5">
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                  {t.landing.catalogSection.title}
                </h2>
                <p className="max-w-prose text-base text-ink-secondary">
                  {t.landing.catalogSection.subtitle}
                </p>
              </div>

              <div
                role="tablist"
                aria-label={t.landing.catalogSection.tabsAria}
                className="velvet-surface no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1"
              >
                {catalogTabs.map((tab) => {
                  const active = catalogFormat === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => selectCatalogFormat(tab.key)}
                      className={`relative inline-flex h-9 shrink-0 items-center justify-center rounded-xl px-3.5 text-xs font-semibold leading-none whitespace-nowrap transition-colors ${
                        active
                          ? 'text-accent-ink'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {active ? (
                        <SlidingTabPill layoutId="landing-catalog-format-pill" />
                      ) : null}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </CinemaReveal>

            <div className="flex min-w-0 items-center gap-3 lg:gap-4">
              <CatalogArrow
                direction="prev"
                label={t.landing.catalogSection.prevAria}
                disabled={!canStepCatalog}
                onClick={() => stepCatalog(-1)}
                className="mb-12 hidden sm:inline-flex"
              />
              <div className="relative min-w-0 flex-1">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div
                    key={`${catalogFormat}:${catalogSetIndex}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.38, ease: CINEMA_EASE }}
                    className="relative grid w-full min-w-0 grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))] sm:gap-4 lg:grid-cols-[repeat(6,minmax(0,1fr))] xl:grid-cols-[repeat(7,minmax(0,1fr))]"
                  >
                    <AnimatePresence
                      mode="popLayout"
                      initial={false}
                      custom={catalogDirection}
                    >
                      {visibleCatalogItems.map((card) => {
                        const visual =
                          CATALOG_CARD_VISUALS[card.id] ??
                          CATALOG_CARD_VISUALS[
                            FORMAT_FALLBACK_VISUAL[card.formatKey].visualKey
                          ];
                        const progressPct = getCatalogProgressPct(
                          card.progress,
                        );
                        const posterKey = `catalog:${card.id}`;
                        const posterUrl =
                          showcaseMedia?.[card.id as ShowcaseMediaId]
                            ?.posterUrl ?? null;
                        const showRealPoster =
                          Boolean(posterUrl) && !failedImages.has(posterKey);

                        const openDetails = () =>
                          setOpenedItem(
                            toShowcaseMediaItem({ ...card, posterUrl }),
                          );

                        return (
                          <motion.article
                            key={card.id}
                            layout="position"
                            layoutDependency={catalogStart}
                            custom={catalogDirection}
                            variants={CATALOG_SLIDE_VARIANTS}
                            initial="enter"
                            animate="center"
                            exit="exit"
                            transition={{ duration: 0.38, ease: CINEMA_EASE }}
                            className="group flex min-w-0 flex-col gap-2.5"
                          >
                            <div
                              className={`@container relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-line bg-gradient-to-br shadow-[inset_0_1px_0_rgba(255,255,250,0.08)] transition duration-300 group-hover:-translate-y-1.5 group-hover:border-accent-bright/65 ${visual.gradient}`}
                            >
                              {showRealPoster && posterUrl ? (
                                <Image
                                  src={posterUrl}
                                  alt={card.title}
                                  fill
                                  sizes="(min-width: 1280px) 12vw, (min-width: 1024px) 14vw, (min-width: 640px) 28vw, 48vw"
                                  className="object-cover transition duration-500 ease-out group-hover:scale-[1.05]"
                                  onError={() => markImageFailed(posterKey)}
                                />
                              ) : (
                                <PosterArtworkSvg motif={visual.motif} />
                              )}

                              <div className="absolute inset-x-2 top-2 z-10 flex items-center justify-between gap-1">
                                <span className="inline-flex h-6 items-center gap-1 rounded-lg border border-[#EAB34B]/45 bg-black/75 px-2 text-xs font-bold tabular-nums text-[#EAB34B] backdrop-blur-md">
                                  ★ {card.score}
                                </span>
                                <span
                                  className={`inline-flex h-6 items-center rounded-lg border bg-black/75 px-1.5 text-xs font-semibold backdrop-blur-md ${FORMAT_BADGE_OVERLAY[card.formatKey]}`}
                                >
                                  {card.formatLabel}
                                </span>
                              </div>

                              <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/92 via-black/50 to-transparent px-2.5 pb-2.5 pt-9">
                                <div className="flex min-w-0 items-center justify-between gap-1.5 text-xs font-medium tabular-nums text-[#FFFFFA]/90">
                                  <span className="hidden min-w-0 truncate @[8.5rem]:block">
                                    {card.statusLabel}
                                  </span>
                                  {card.formatKey === 'movie' ? null : (
                                    <span className="ml-auto shrink-0">
                                      {card.progress}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="absolute inset-x-0 bottom-0 z-10 h-1 bg-white/15">
                                <div
                                  className={`h-full ${
                                    card.statusKey === 'completed'
                                      ? 'bg-[#34D399]'
                                      : 'bg-[#912F40]'
                                  }`}
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>

                              <CatalogCardDetails
                                onOpen={openDetails}
                                card={card}
                                ariaPrefix={
                                  t.landing.catalogSection.detailsAriaPrefix
                                }
                              />
                            </div>

                            <div className="space-y-1 px-0.5">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT_CLASSES[card.statusKey]}`}
                                />
                                <h3 className="truncate font-display text-sm font-semibold text-ink transition-colors group-hover:text-accent-bright">
                                  {card.title}
                                </h3>
                              </div>
                              <p className="truncate text-xs tabular-nums text-ink-muted">
                                {card.formatLabel} · {card.year}
                              </p>
                            </div>
                          </motion.article>
                        );
                      })}
                    </AnimatePresence>
                  </motion.div>
                </AnimatePresence>
              </div>
              <CatalogArrow
                direction="next"
                label={t.landing.catalogSection.nextAria}
                disabled={!canStepCatalog}
                onClick={() => stepCatalog(1)}
                className="mb-12 hidden sm:inline-flex"
              />
            </div>

            {/* Phones: no room beside the covers */}
            <div className="flex justify-center gap-3 sm:hidden">
              <CatalogArrow
                direction="prev"
                label={t.landing.catalogSection.prevAria}
                disabled={!canStepCatalog}
                onClick={() => stepCatalog(-1)}
                className="inline-flex"
              />
              <CatalogArrow
                direction="next"
                label={t.landing.catalogSection.nextAria}
                disabled={!canStepCatalog}
                onClick={() => stepCatalog(1)}
                className="inline-flex"
              />
            </div>
          </div>
        </section>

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

        {/* Final Cinematographic CTA Banner */}
        <section className="mx-auto w-full max-w-[1920px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
          <CinemaReveal>
            <div className="velvet-surface relative overflow-hidden rounded-3xl px-5 py-12 text-center sm:px-12 sm:py-16">
              <PosterWallBackdrop posterUrls={ctaPosterUrls} />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-gold/55 to-transparent"
              />
              <div className="relative mx-auto max-w-2xl space-y-4">
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-4xl">
                  {t.landing.finalCta.title}
                </h2>
                <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
                  {t.landing.finalCta.subtitle}
                </p>
                <div className="pt-2">{finalCtaSlot}</div>
              </div>
            </div>
          </CinemaReveal>
        </section>
      </main>

      <SiteFooter />

      <LandingDetailsDialog
        item={openedItem}
        onClose={() => setOpenedItem(null)}
      />
    </div>
  );
}
