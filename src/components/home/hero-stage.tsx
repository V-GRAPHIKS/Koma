'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { MediaImage } from '@/components/shared/media-image';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  CATALOG_CARD_VISUALS,
  PosterArtworkSvg,
} from '@/components/home/poster-artwork';
import { useI18n } from '@/components/providers/preferences-provider';
import {
  CINEMA_EASE,
  CinemaReveal,
  CinemaStagger,
  CinemaStaggerItem,
} from '@/components/shared/motion-primitives';
import type { ShowcaseMediaId } from '@/lib/showcase/showcase-media';

const HERO_AUTOPLAY_MS = 6500;
export const HERO_BATCH_SIZE = 5;
const HERO_ROTATION_INTERVAL_MS = 5 * 60 * 1000;

export interface HeroSlide {
  id: string;
  /** The drawing shown without a picture. */
  backdropId: 'dune' | 'severance' | 'frieren';
  visualKey: ShowcaseMediaId;
  title: string;
  /** Format and year. */
  meta: string;
  dotClass: string;
  score: string | null;
  synopsis: string;
  posterUrl: string | null;
  backdropUrl: string | null;
}

export interface HeroCopy {
  titleBefore: string;
  titleAccent: string;
  titleAfter: string;
  subtitle: string;
}

function HeroStageBackdrop({
  slideId,
}: {
  slideId: 'dune' | 'severance' | 'frieren';
}) {
  if (slideId === 'dune') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 960 540"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
      >
        <defs>
          <radialGradient id="koma-dune-sun" cx="72%" cy="38%" r="48%">
            <stop offset="0%" stopColor="#EAB34B" stopOpacity="0.45" />
            <stop offset="48%" stopColor="#912F40" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#080705" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="960" height="540" fill="url(#koma-dune-sun)" />
        <circle cx="690" cy="210" r="126" fill="#EAB34B" fillOpacity="0.16" />
        <circle cx="712" cy="210" r="102" fill="#080705" fillOpacity="0.84" />
        <circle
          cx="690"
          cy="210"
          r="158"
          fill="none"
          stroke="#FFFFFA"
          strokeOpacity="0.1"
          strokeWidth="1.2"
        />
        <path
          d="M280 540 Q520 355 960 430 L960 540 Z"
          fill="#702632"
          fillOpacity="0.28"
        />
        <path
          d="M360 540 Q660 400 960 480 L960 540 Z"
          fill="#080705"
          fillOpacity="0.85"
        />
      </svg>
    );
  }

  if (slideId === 'severance') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 960 540"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
      >
        <defs>
          <radialGradient id="koma-sev-glow" cx="74%" cy="44%" r="50%">
            <stop offset="0%" stopColor="#5896F0" stopOpacity="0.34" />
            <stop offset="50%" stopColor="#40434E" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#080705" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="960" height="540" fill="url(#koma-sev-glow)" />
        <rect
          x="470"
          y="64"
          width="390"
          height="412"
          fill="none"
          stroke="#FFFFFA"
          strokeOpacity="0.12"
          strokeWidth="1.5"
        />
        <rect
          x="535"
          y="112"
          width="260"
          height="316"
          fill="none"
          stroke="#5896F0"
          strokeOpacity="0.28"
          strokeWidth="1.5"
        />
        <rect
          x="595"
          y="162"
          width="140"
          height="216"
          fill="none"
          stroke="#912F40"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <line
          x1="665"
          y1="30"
          x2="665"
          y2="510"
          stroke="#FFFFFA"
          strokeOpacity="0.14"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 960 540"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
    >
      <defs>
        <radialGradient id="koma-frieren-glow" cx="73%" cy="42%" r="52%">
          <stop offset="0%" stopColor="#912F40" stopOpacity="0.48" />
          <stop offset="45%" stopColor="#702632" stopOpacity="0.36" />
          <stop offset="100%" stopColor="#080705" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="960" height="540" fill="url(#koma-frieren-glow)" />
      <circle
        cx="685"
        cy="240"
        r="160"
        fill="none"
        stroke="#C084FC"
        strokeOpacity="0.22"
        strokeWidth="1.4"
      />
      <circle
        cx="685"
        cy="240"
        r="108"
        fill="none"
        stroke="#EAB34B"
        strokeOpacity="0.32"
        strokeDasharray="6 6"
        strokeWidth="1.4"
      />
      <path
        d="M685 88 L702 224 L832 240 L702 256 L685 392 L668 256 L538 240 L668 224 Z"
        fill="#FFFFFA"
        fillOpacity="0.15"
      />
      <circle cx="685" cy="240" r="18" fill="#DF5B72" fillOpacity="0.52" />
    </svg>
  );
}

/** The main banner of each section, five titles at a time. */
export function HeroStage({
  slides: allSlides,
  storageKey,
  copy,
  ctaSlot,
  renderBackdrop,
}: {
  slides: readonly HeroSlide[];
  /** Where the browser remembers the last group shown. */
  storageKey: string;
  copy: HeroCopy;
  ctaSlot: ReactNode;
  /** For titles without a wide picture. */
  renderBackdrop?: (slide: HeroSlide) => ReactNode;
}) {
  const { t } = useI18n();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [batchIndex, setBatchIndex] = useState(0);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [isHeroPanelHovered, setIsHeroPanelHovered] = useState(false);
  const [isHeroPanelFocused, setIsHeroPanelFocused] = useState(false);
  const isHeroPaused = isHeroPanelHovered || isHeroPanelFocused;
  const [failedImages, setFailedImages] = useState<Set<string>>(
    () => new Set(),
  );

  const hasHandledMountBatchRef = useRef(false);
  const resolvedMountBatchRef = useRef<number | null>(null);
  const batchIndexRef = useRef(0);

  const totalHeroBatches = Math.max(
    1,
    Math.ceil(allSlides.length / HERO_BATCH_SIZE),
  );
  const canRotateHeroBatches = totalHeroBatches > 1;

  const advanceHeroBatch = useCallback(() => {
    if (!canRotateHeroBatches) {
      return;
    }

    const nextBatch = (batchIndexRef.current + 1) % totalHeroBatches;
    batchIndexRef.current = nextBatch;
    try {
      window.sessionStorage.setItem(storageKey, String(nextBatch));
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
    setBatchIndex(nextBatch);
    setActiveSlideIndex(0);
  }, [canRotateHeroBatches, storageKey, totalHeroBatches]);

  useEffect(() => {
    if (!canRotateHeroBatches) {
      return;
    }

    if (!hasHandledMountBatchRef.current) {
      hasHandledMountBatchRef.current = true;
      try {
        const stored = window.sessionStorage.getItem(storageKey);
        if (stored === null) {
          window.sessionStorage.setItem(storageKey, '0');
          resolvedMountBatchRef.current = 0;
        } else {
          const parsed = Number.parseInt(stored, 10);
          const current =
            Number.isFinite(parsed) && parsed >= 0
              ? parsed % totalHeroBatches
              : 0;
          const nextBatch = (current + 1) % totalHeroBatches;
          window.sessionStorage.setItem(storageKey, String(nextBatch));
          resolvedMountBatchRef.current = nextBatch;
        }
      } catch {
        resolvedMountBatchRef.current = 0;
      }
    }

    const targetBatch = resolvedMountBatchRef.current;
    if (targetBatch === null || targetBatch === 0) {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      batchIndexRef.current = targetBatch;
      resolvedMountBatchRef.current = null;
      setBatchIndex(targetBatch);
      setActiveSlideIndex(0);
    });

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [canRotateHeroBatches, storageKey, totalHeroBatches]);

  useEffect(() => {
    if (!canRotateHeroBatches) {
      return;
    }

    const intervalId = window.setInterval(
      advanceHeroBatch,
      HERO_ROTATION_INTERVAL_MS,
    );

    return () => {
      window.clearInterval(intervalId);
    };
  }, [advanceHeroBatch, canRotateHeroBatches]);

  const slides = useMemo(() => {
    if (!canRotateHeroBatches) {
      return allSlides;
    }
    const start = (batchIndex % totalHeroBatches) * HERO_BATCH_SIZE;
    return Array.from(
      { length: HERO_BATCH_SIZE },
      (_, offset) => allSlides[(start + offset) % allSlides.length],
    );
  }, [allSlides, batchIndex, canRotateHeroBatches, totalHeroBatches]);

  const slideCount = slides.length;
  const safeSlideIndex = activeSlideIndex < slideCount ? activeSlideIndex : 0;

  useEffect(() => {
    if (prefersReducedMotion || isHeroPaused || slideCount <= 1) {
      return;
    }

    const timer = window.setTimeout(() => {
      setActiveSlideIndex((prev) => (prev + 1) % slideCount);
    }, HERO_AUTOPLAY_MS);

    return () => window.clearTimeout(timer);
  }, [
    activeSlideIndex,
    batchIndex,
    isHeroPaused,
    prefersReducedMotion,
    slideCount,
  ]);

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

  const activeSlide: HeroSlide | undefined = slides[safeSlideIndex];
  const activeHeroVisual =
    CATALOG_CARD_VISUALS[activeSlide?.visualKey ?? 'frieren'];

  const heroBackdropKey = `hero-backdrop:${activeSlide?.id}`;
  const heroBackdropPosterKey = `hero-backdrop-poster:${activeSlide?.id}`;
  const useHeroBackdrop =
    Boolean(activeSlide?.backdropUrl) && !failedImages.has(heroBackdropKey);
  const useHeroPosterBackdrop =
    !useHeroBackdrop &&
    Boolean(activeSlide?.posterUrl) &&
    !failedImages.has(heroBackdropPosterKey);
  const heroStageImageUrl = useHeroBackdrop
    ? activeSlide?.backdropUrl
    : useHeroPosterBackdrop
      ? activeSlide?.posterUrl
      : null;
  const heroStageImageErrorKey = useHeroBackdrop
    ? heroBackdropKey
    : heroBackdropPosterKey;

  const heroThumbKey = `hero-thumb:${activeSlide?.id}`;
  const heroThumbUrl =
    activeSlide?.posterUrl && !failedImages.has(heroThumbKey)
      ? activeSlide?.posterUrl
      : null;

  const handlePrevSlide = () => {
    setActiveSlideIndex((prev) => (prev - 1 + slideCount) % slideCount);
  };

  const handleNextSlide = () => {
    setActiveSlideIndex((prev) => (prev + 1) % slideCount);
  };

  return (
    <section className="relative flex min-h-[76vh] w-full flex-col justify-end overflow-hidden border-b border-line bg-canvas text-ink lg:min-h-[84vh] dark:bg-[#080705] dark:text-[#FFFFFA]">
      {/* Crossfading Cinema Stage Backdrop with Ken Burns */}
      <div
        aria-hidden="true"
        className="hero-backdrop-mask pointer-events-none absolute inset-y-0 right-0 w-full overflow-hidden lg:w-[82%]"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSlide?.id ?? 'empty'}
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: CINEMA_EASE }}
            className="absolute inset-0"
          >
            {activeSlide && renderBackdrop ? (
              renderBackdrop(activeSlide)
            ) : heroStageImageUrl ? (
              <MediaImage
                src={heroStageImageUrl}
                alt=""
                fill
                priority
                sizes="(min-width: 1024px) 82vw, 100vw"
                className="animate-ken-burns object-cover object-center opacity-60 sm:opacity-70 lg:opacity-95 dark:opacity-65"
                onError={() => markImageFailed(heroStageImageErrorKey)}
              />
            ) : (
              <div className="animate-ken-burns h-full w-full opacity-60 sm:opacity-70 lg:opacity-95 dark:opacity-100">
                <HeroStageBackdrop
                  slideId={activeSlide?.backdropId ?? 'frieren'}
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/55 to-canvas/15 lg:from-canvas/85 lg:via-transparent lg:via-20% lg:to-transparent dark:from-[#080705] dark:via-transparent dark:to-[#080705]/55" />
        <div className="absolute inset-0 bg-[#080705]/60 lg:hidden" />
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(520px circle at 64% 84%, rgba(234, 179, 75, 0.08), transparent 62%)',
        }}
      />

      <div className="relative z-10 mx-auto flex w-full max-w-[1920px] flex-1 flex-col justify-end px-4 py-12 sm:px-6 sm:py-16 lg:px-10 lg:pt-20 lg:pb-[clamp(6rem,18vh,13rem)]">
        <div className="grid min-w-0 items-end gap-10 lg:grid-cols-12">
          <CinemaStagger
            immediate
            staggerChildren={0.08}
            className="min-w-0 space-y-6 lg:col-span-7 xl:col-span-6"
          >
            <CinemaStaggerItem y={18} className="space-y-4">
              <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl lg:text-6xl xl:text-[64px] xl:leading-[1.01] dark:text-[#FFFFFA]">
                {copy.titleBefore}{' '}
                <span className="text-accent-bright">{copy.titleAccent}</span>
                {copy.titleAfter}
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg dark:text-[#C9CBD6]">
                {copy.subtitle}
              </p>
            </CinemaStaggerItem>

            <CinemaStaggerItem y={14} className="pt-1">
              {ctaSlot}
            </CinemaStaggerItem>
          </CinemaStagger>

          {/* Right-side Featured Work Glass Card & Animated Slide Controls */}
          {activeSlide ? (
            <CinemaReveal
              immediate
              delay={0.16}
              y={18}
              className="flex min-w-0 flex-col items-stretch justify-end gap-4 lg:col-span-5 lg:items-end xl:col-span-6"
            >
              {/* Autoplay pauses only while this card is in use */}
              <div
                onMouseEnter={() => setIsHeroPanelHovered(true)}
                onMouseLeave={() => setIsHeroPanelHovered(false)}
                onFocus={(event) => {
                  // A mouse click also focuses; only keyboard focus pauses.
                  if (event.target.matches(':focus-visible')) {
                    setIsHeroPanelFocused(true);
                  }
                }}
                onBlur={(event) => {
                  if (
                    !event.currentTarget.contains(event.relatedTarget as Node)
                  ) {
                    setIsHeroPanelFocused(false);
                  }
                }}
                className="w-full min-w-0 max-w-md rounded-2xl border border-[#8F9BB3] bg-white/95 p-4 text-ink shadow-[0_24px_56px_-14px_rgba(15,17,23,0.32)] backdrop-blur-xl sm:p-5 dark:border-white/20 dark:bg-[#101014]/82 dark:text-[#FFFFFA] dark:shadow-[inset_0_1px_0_rgba(255,255,250,0.12),0_22px_48px_-20px_rgba(0,0,0,0.8)]"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary dark:text-[#B4B6C2]">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent-bright dark:bg-accent-bright" />
                    {t.landing.heroShowcase.featuredLabel}
                  </span>
                  <span className="text-xs tabular-nums text-ink-muted dark:text-[#7B7E8C]">
                    {String(safeSlideIndex + 1).padStart(2, '0')} /{' '}
                    {String(slideCount).padStart(2, '0')}
                  </span>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeSlide?.id ?? 'empty'}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.35, ease: CINEMA_EASE }}
                    className="flex items-start gap-3.5"
                  >
                    <div
                      className={`relative aspect-[2/3] w-16 shrink-0 overflow-hidden rounded-xl border border-line bg-gradient-to-br shadow-md dark:border-white/15 dark:shadow-lg ${activeHeroVisual.gradient}`}
                    >
                      {heroThumbUrl ? (
                        <MediaImage
                          src={heroThumbUrl}
                          alt={activeSlide.title}
                          fill
                          sizes="64px"
                          className="object-cover"
                          onError={() => markImageFailed(heroThumbKey)}
                        />
                      ) : (
                        <PosterArtworkSvg motif={activeHeroVisual.motif} />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${activeSlide.dotClass}`}
                            />
                            <span className="truncate text-xs font-semibold text-ink-secondary dark:text-[#B4B6C2]">
                              {activeSlide.meta}
                            </span>
                          </div>
                          <h2 className="line-clamp-2 font-display text-xl font-extrabold leading-tight tracking-tight text-ink sm:text-2xl dark:text-[#FFFFFA] hyphens-auto break-words">
                            {activeSlide.title}
                          </h2>
                        </div>

                        {activeSlide.score ? (
                          <span className="inline-flex h-8 shrink-0 items-center rounded-lg border border-gold/40 bg-gold-soft px-2.5 text-xs font-bold tabular-nums text-gold dark:border-[#EAB34B]/45 dark:bg-[#EAB34B]/15 dark:text-[#EAB34B]">
                            ★ {activeSlide.score}
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-secondary dark:text-[#B4B6C2]">
                        {activeSlide.synopsis}
                      </p>
                    </div>
                  </motion.div>
                </AnimatePresence>

                {/* Slide Selectors with Animated Autoplay Progress Bar */}
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4 dark:border-white/10">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {slides.map((slide, idx) => {
                      const isActive = idx === safeSlideIndex;
                      return (
                        <button
                          key={slide.id}
                          type="button"
                          aria-label={`${t.landing.heroShowcase.selectSlideAriaPrefix}: ${slide.title}`}
                          aria-pressed={isActive}
                          onClick={() => setActiveSlideIndex(idx)}
                          className={`relative h-2 overflow-hidden rounded-full transition-all duration-300 ${
                            isActive
                              ? 'w-8 bg-subtle sm:w-12 dark:bg-white/20'
                              : 'w-2 bg-subtle hover:bg-line-strong sm:w-3 dark:bg-white/20 dark:hover:bg-white/40'
                          }`}
                        >
                          {isActive ? (
                            prefersReducedMotion || isHeroPaused ? (
                              <span className="absolute inset-0 rounded-full bg-accent-bright dark:bg-accent-bright" />
                            ) : (
                              <motion.span
                                key={`progress-${batchIndex}-${safeSlideIndex}`}
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: 1 }}
                                transition={{
                                  duration: HERO_AUTOPLAY_MS / 1000,
                                  ease: 'linear',
                                }}
                                className="absolute inset-0 origin-left rounded-full bg-gradient-to-r from-accent-bright to-gold dark:from-accent-bright dark:to-[#EAB34B]"
                              />
                            )
                          ) : null}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canRotateHeroBatches ? (
                      <button
                        type="button"
                        onClick={advanceHeroBatch}
                        aria-label={t.landing.heroShowcase.refreshBatchAria}
                        title={t.landing.heroShowcase.refreshBatchAria}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-surface text-ink shadow-xs transition hover:border-accent-bright hover:bg-elevated active:scale-95 sm:h-10 sm:w-10 dark:border-white/15 dark:bg-[#181920]/90 dark:text-[#FFFFFA] dark:hover:border-accent-bright/70 dark:hover:bg-[#232530]"
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 20 20"
                          fill="none"
                          className="h-4 w-4"
                        >
                          <path
                            d="M15.75 10a5.75 5.75 0 1 1-1.39-3.75M15.75 4.25v2.5h-2.5"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={handlePrevSlide}
                      aria-label={t.landing.heroShowcase.previousSlideAria}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-surface text-ink shadow-xs transition hover:border-accent-bright hover:bg-elevated active:scale-95 sm:h-10 sm:w-10 dark:border-white/15 dark:bg-[#181920]/90 dark:text-[#FFFFFA] dark:hover:border-accent-bright/70 dark:hover:bg-[#232530]"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 20 20"
                        fill="none"
                        className="h-4 w-4"
                      >
                        <path
                          d="M12.5 5.5L8 10l4.5 4.5"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={handleNextSlide}
                      aria-label={t.landing.heroShowcase.nextSlideAria}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-surface text-ink shadow-xs transition hover:border-accent-bright hover:bg-elevated active:scale-95 sm:h-10 sm:w-10 dark:border-white/15 dark:bg-[#181920]/90 dark:text-[#FFFFFA] dark:hover:border-accent-bright/70 dark:hover:bg-[#232530]"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 20 20"
                        fill="none"
                        className="h-4 w-4"
                      >
                        <path
                          d="M7.5 5.5L12 10l-4.5 4.5"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </CinemaReveal>
          ) : null}
        </div>
      </div>
    </section>
  );
}
