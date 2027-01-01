'use client';

import {
  getMediaFormat,
  isManga,
  type MediaFormat,
} from '@/lib/books/manga';
import { useState } from 'react';
import { EntryDetailModal } from '@/components/library/entry-detail-modal';
import { useI18n } from '@/components/providers/preferences-provider';
import { useLocalizedEntries } from '@/components/shared/use-localized-titles';
import {
  CinemaStagger,
  CinemaStaggerItem,
} from '@/components/shared/motion-primitives';
import { PosterImage } from '@/components/shared/poster-image';
import type { MediaType, UserEntryDTO } from '@/types/media';

interface ProfileHighlightsStripProps {
  /** The favourites the user chose, first chosen first. */
  highlights: UserEntryDTO[];
  isOwnProfile: boolean;
}

/** One row on the widest screens; the rest waits for "Show all". */
const COLLAPSED_COUNT = 6;

const FORMAT_DOT_CLASSES: Record<MediaFormat, string> = {
  movie: 'bg-format-movie',
  tv: 'bg-format-tv',
  anime: 'bg-format-anime',
  book: 'bg-format-book',
  manga: 'bg-format-manga',
  game: 'bg-format-game',
};

/** Gold, silver and bronze for the first three. */
const MEDAL_CLASSES = [
  {
    frame:
      'border-[#F2B93F] shadow-[0_0_22px_-4px_rgba(242,185,63,0.55)] group-hover:border-[#FFD673]',
    seal: 'border-[#FFD673] bg-[#F2B93F] text-[#14110B]',
  },
  {
    frame:
      'border-[#CBD5E4] shadow-[0_0_22px_-4px_rgba(203,213,228,0.55)] group-hover:border-[#F1F5FB]',
    seal: 'border-[#F1F5FB] bg-[#CBD5E4] text-[#14110B]',
  },
  {
    frame:
      'border-[#DE8248] shadow-[0_0_22px_-4px_rgba(222,130,72,0.55)] group-hover:border-[#F5A873]',
    seal: 'border-[#F5A873] bg-[#DE8248] text-[#14110B]',
  },
];

export function ProfileHighlightsStrip({
  highlights: savedHighlights,
  isOwnProfile,
}: ProfileHighlightsStripProps) {
  const { t } = useI18n();
  const [selectedHighlight, setSelectedHighlight] =
    useState<UserEntryDTO | null>(null);
  const highlights = useLocalizedEntries(savedHighlights);
  const [isExpanded, setIsExpanded] = useState(false);

  if (highlights.length === 0 && !isOwnProfile) {
    return null;
  }

  const shownHighlights = isExpanded
    ? highlights
    : highlights.slice(0, COLLAPSED_COUNT);

  const typeLabels: Record<MediaType, string> = {
    movie: t.common.formats.movie,
    tv: t.common.formats.tv,
    anime: t.common.formats.anime,
    book: t.common.formats.book,
    game: t.common.formats.game,
  };

  return (
    <section
      aria-label={t.publicProfile.highlights.title}
      className="min-w-0 space-y-4"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <h2 className="truncate font-display text-lg font-extrabold tracking-tight text-ink sm:text-xl">
            {t.publicProfile.highlights.title}
          </h2>
        </div>
      </div>

      <CinemaStagger
        // Titles that join after the entrance animation would stay invisible.
        key={shownHighlights.map(({ id }) => id).join()}
        immediate={isExpanded}
        staggerChildren={isExpanded ? 0.02 : 0.08}
        className="grid min-w-0 grid-cols-[repeat(2,minmax(0,1fr))] gap-3.5 sm:gap-5 lg:grid-cols-[repeat(4,minmax(0,1fr))] xl:grid-cols-[repeat(6,minmax(0,1fr))]"
      >
        {shownHighlights.map((entry, index) => {
          const rank = index + 1;
          const rankLabel = `#${String(rank).padStart(2, '0')}`;
          const medal = MEDAL_CLASSES.at(index);
          const hasReview = Boolean(
            entry.review && entry.review.trim().length > 0,
          );

          return (
            <CinemaStaggerItem
              key={entry.id}
              y={18}
              // The last two only complete the wider row.
              className={
                isExpanded || index < 4 ? 'min-w-0' : 'hidden min-w-0 xl:block'
              }
            >
              <button
                type="button"
                onClick={() => setSelectedHighlight(entry)}
                aria-label={`${t.publicProfile.highlights.openAriaPrefix} ${entry.media.title}`}
                className="group flex w-full min-w-0 flex-col gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                <div
                  className={`relative aspect-[2/3] w-full overflow-hidden rounded-2xl bg-surface transition-all duration-300 group-hover:-translate-y-1 ${
                    medal
                      ? `border-2 ${medal.frame}`
                      : 'border border-line/80 shadow-xs group-hover:border-accent-bright/55 group-hover:shadow-[0_18px_36px_-18px_rgba(0,0,0,0.6)]'
                  }`}
                >
                  <PosterImage
                    src={entry.media.posterUrl}
                    alt={entry.media.title}
                    fill
                    sizes="(min-width: 1280px) 16vw, (min-width: 1024px) 25vw, 46vw"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    seed={entry.media.externalId}
                  />

                  {/* Top Rank & Score Seals */}
                  <div className="absolute inset-x-2.5 top-2.5 z-10 flex items-center justify-between gap-1.5">
                    <span
                      className={`inline-flex h-7 items-center rounded-full border px-2.5 text-xs font-extrabold leading-none tracking-tight backdrop-blur-md ${
                        medal
                          ? medal.seal
                          : 'border-white/15 bg-black/75 text-[#FFFFFA]'
                      }`}
                    >
                      {rankLabel}
                    </span>

                    {entry.score !== null ? (
                      <span className="velvet-glass-dark inline-flex h-7 items-center rounded-full border-[#EAB34B]/45 px-2.5 text-xs font-bold leading-none tabular-nums text-[#EAB34B]">
                        ★ {entry.score}
                      </span>
                    ) : null}
                  </div>

                  {/* Base gradient vignette */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

                  {/* Hover Review Quote Overlay (when written review exists) */}
                  {hasReview ? (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 translate-y-2 bg-gradient-to-t from-black/95 via-black/80 to-transparent px-3 pb-3 pt-10 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                      <p className="line-clamp-3 text-xs italic leading-relaxed text-[#FFFFFA]/90">
                        &ldquo;{entry.review}&rdquo;
                      </p>
                    </div>
                  ) : null}
                </div>

                <div className="w-full min-w-0 space-y-0.5 px-0.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${FORMAT_DOT_CLASSES[getMediaFormat(entry.media)]}`}
                    />
                    <p className="min-w-0 flex-1 truncate font-display text-sm font-semibold text-ink transition group-hover:text-accent-bright sm:text-base">
                      {entry.media.title}
                    </p>
                  </div>

                  <p className="truncate text-xs tabular-nums text-ink-muted">
                    {isManga(entry.media) ? t.common.formats.manga : typeLabels[entry.media.type]}
                    {entry.media.releaseYear
                      ? ` · ${entry.media.releaseYear}`
                      : ''}
                  </p>
                </div>
              </button>
            </CinemaStaggerItem>
          );
        })}
      </CinemaStagger>

      {highlights.length === 0 ? (
        <p className="text-sm leading-relaxed text-ink-secondary">
          {t.publicProfile.highlights.emptyOwnHint}
        </p>
      ) : null}

      {highlights.length > 4 ? (
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((current) => !current)}
          className={`inline-flex h-11 w-full items-center justify-center rounded-xl border border-line-strong bg-surface px-4 text-xs font-semibold leading-none text-ink shadow-xs transition hover:border-accent-bright/70 hover:bg-elevated sm:w-auto ${
            highlights.length <= COLLAPSED_COUNT ? 'xl:hidden' : ''
          }`}
        >
          {isExpanded
            ? t.publicProfile.highlights.showLess
            : `${t.publicProfile.highlights.showAll} (${highlights.length})`}
        </button>
      ) : null}

      <EntryDetailModal
        entry={selectedHighlight}
        readOnly
        onClose={() => setSelectedHighlight(null)}
      />
    </section>
  );
}
