'use client';

import { MediaImage } from '@/components/shared/media-image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import { CinemaReveal } from '@/components/shared/motion-primitives';
import { toSmallCover } from '@/lib/media-image';
import type { SiteSection } from '@/types/media';

/** Three rows on the widest screens. */
const CTA_POSTER_TILES = 48;

export function LandingFinalActions({
  username,
  section = 'entertainment',
}: {
  username: string | null;
  section?: SiteSection;
}) {
  const { t } = useI18n();

  if (username) {
    return (
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href={
            section === 'entertainment'
              ? '/library'
              : `/library?section=${section}`
          }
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

/** A tilted wall of covers, dark in the middle so the text stays readable. */
function PosterWallBackdrop({ posterUrls }: { posterUrls: readonly string[] }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-r from-accent-deep via-[#15161B] to-accent-deep"
    >
      {posterUrls.length > 0 ? (
        <div className="absolute left-1/2 top-1/2 grid w-[112%] -translate-x-1/2 -translate-y-1/2 -rotate-4 grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-3">
          {Array.from({ length: CTA_POSTER_TILES }, (_, index) => (
            <div
              key={index}
              className="relative aspect-[2/3] overflow-hidden rounded-lg bg-elevated"
            >
              <MediaImage
                src={toSmallCover(posterUrls[index % posterUrls.length])}
                alt=""
                fill
                sizes="160px"
                className="object-cover"
              />
            </div>
          ))}
        </div>
      ) : null}
      <div className="absolute inset-0 bg-accent-deep/35 mix-blend-multiply" />
      <div className="absolute inset-0 bg-[#080705]/80 sm:bg-transparent sm:bg-gradient-to-r sm:from-[#080705]/45 sm:via-[#080705]/95 sm:to-[#080705]/45" />
    </div>
  );
}

/** The invitation at the end of each landing page, over its own covers. */
export function FinalCta({
  posterUrls,
  actionsSlot,
}: {
  posterUrls: readonly string[];
  actionsSlot: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <section className="mx-auto w-full max-w-[1920px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
      <CinemaReveal>
        <div className="velvet-surface relative overflow-hidden rounded-3xl px-5 py-12 text-center sm:px-12 sm:py-16">
          <PosterWallBackdrop posterUrls={posterUrls} />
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
            <div className="pt-2">{actionsSlot}</div>
          </div>
        </div>
      </CinemaReveal>
    </section>
  );
}
