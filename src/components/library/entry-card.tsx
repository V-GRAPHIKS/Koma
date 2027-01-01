'use client';

import {
  getMediaFormat,
  isManga,
  type MediaFormat,
} from '@/lib/books/manga';
import { getFilmCoverId } from '@/lib/media/film-cover';
import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { GameCaseFront } from '@/components/games/game-case-front';
import { useI18n } from '@/components/providers/preferences-provider';
import { SPRING_SNAPPY } from '@/components/shared/motion-primitives';
import { PosterImage } from '@/components/shared/poster-image';
import type { MediaGridViewMode } from '@/components/shared/virtualized-media-grid';
import { toGame } from '@/lib/games/media-item';
import type { Dictionary } from '@/lib/i18n/types';
import type { GamePlatform } from '@/types/games';
import type { EntryStatus, MediaType, UserEntryDTO } from '@/types/media';

/** Pages added by one click: a book has hundreds of them. */
export const BOOK_PAGE_STEP = 10;

export interface EntryOptimisticPatch {
  status?: EntryStatus;
  progress?: number;
  score?: number | null;
  review?: string | null;
  isFavorite?: boolean;
}

/** "Watching", in the words of each type of title. */
export function getWatchingLabel(
  type: MediaType,
  statuses: Dictionary['common']['statuses'],
): string {
  return type === 'book'
    ? statuses.reading
    : type === 'game'
      ? statuses.playing
      : statuses.watching;
}

interface EntryCardProps {
  entry: UserEntryDTO;
  variant?: MediaGridViewMode;
  readOnly?: boolean;
  onUpdate?: (entryId: string, patch: EntryOptimisticPatch) => void;
  onOpenDetail?: (entry: UserEntryDTO) => void;
  /** The case is open on screen: its place stays empty meanwhile. */
  isCaseOut?: boolean;
}

export const ENTRY_STATUS_STYLES: Record<EntryStatus, string> = {
  watching:
    'border-status-watching/35 bg-status-watching-soft text-status-watching',
  completed:
    'border-status-completed/35 bg-status-completed-soft text-status-completed',
  planned:
    'border-status-planned/35 bg-status-planned-soft text-status-planned',
  dropped:
    'border-status-abandoned/35 bg-status-abandoned-soft text-status-abandoned',
};

export const MEDIA_TYPE_BADGE_STYLES: Record<MediaFormat, string> = {
  movie: 'border-format-movie/35 bg-format-movie-soft text-format-movie',
  tv: 'border-format-tv/35 bg-format-tv-soft text-format-tv',
  anime: 'border-format-anime/35 bg-format-anime-soft text-format-anime',
  book: 'border-format-book/35 bg-format-book-soft text-format-book',
  manga: 'border-format-manga/35 bg-format-manga-soft text-format-manga',
  game: 'border-format-game/35 bg-format-game-soft text-format-game',
};

export const PLATFORM_BADGE_STYLES: Record<GamePlatform, string> = {
  playstation:
    'border-platform-playstation/35 bg-platform-playstation-soft text-platform-playstation',
  xbox:
    'border-platform-xbox/35 bg-platform-xbox-soft text-platform-xbox',
  nintendo:
    'border-platform-nintendo/35 bg-platform-nintendo-soft text-platform-nintendo',
  pc:
    'border-platform-pc/35 bg-platform-pc-soft text-platform-pc',
  other:
    'border-platform-other/35 bg-platform-other-soft text-platform-other',
  multi:
    'border-platform-multi/35 bg-platform-multi-soft text-platform-multi',
};

const FORMAT_DOT_CLASSES: Record<MediaFormat, string> = {
  movie: 'bg-format-movie',
  tv: 'bg-format-tv',
  anime: 'bg-format-anime',
  book: 'bg-format-book',
  manga: 'bg-format-manga',
  game: 'bg-format-game',
};

const STATUS_DOT_CLASSES: Record<EntryStatus, string> = {
  watching: 'bg-status-watching',
  completed: 'bg-status-completed',
  planned: 'bg-status-planned',
  dropped: 'bg-status-abandoned',
};

/** Solid gold, so it is not mistaken for the score next to it. */
function FavoriteMark({ className }: { className: string }) {
  const { t } = useI18n();
  return (
    <span
      role="img"
      aria-label={t.detailModal.favorite}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#EAB34B] text-[#16120A] ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="currentColor"
        className="h-3.5 w-3.5"
      >
        <path d="M8 1.9l1.9 3.8 4.2.6-3 3 .7 4.2L8 11.5l-3.8 2 .7-4.2-3-3 4.2-.6L8 1.9z" />
      </svg>
    </span>
  );
}

export function EntryCard({
  entry,
  variant = 'gallery',
  readOnly = false,
  onUpdate,
  onOpenDetail,
  isCaseOut = false,
}: EntryCardProps) {
  const { t } = useI18n();
  const { media } = entry;
  const maxEpisodes = media.totalEpisodes;
  const canDecrement = entry.progress > 0;
  const canIncrement = maxEpisodes === null || entry.progress < maxEpisodes;
  const hasReview = Boolean(entry.review && entry.review.trim().length > 0);
  // Only in the owner's library: the profile has a section for favourites.
  const showsFavorite = entry.isFavorite && !readOnly;
  const isCompleted = entry.status === 'completed';
  // A film or a game is either finished or not: no episode count to show.
  const isGame = media.type === 'game';
  const isSingle = media.type === 'movie' || isGame;
  const game = isGame ? toGame(media) : null;
  const isBook = media.type === 'book';
  const manga = isManga(media);
  const step = isBook && !manga ? BOOK_PAGE_STEP : 1;
  const incrementLabel = isGame
    ? t.games.markPlayed
    : isSingle
      ? t.library.card.markWatched
      : `+${step}`;
  const incrementAriaPrefix = isGame
    ? t.games.markPlayedAriaPrefix
    : isSingle
      ? t.library.card.markWatchedAriaPrefix
      : isBook && !manga
        ? t.books.incrementAriaPrefix
        : t.library.card.incrementAriaPrefix;
  const decrementAriaPrefix = isBook && !manga
    ? t.books.decrementAriaPrefix
    : t.library.card.decrementAriaPrefix;

  const [justCompleted, setJustCompleted] = useState(false);
  const completionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (completionTimerRef.current) {
        clearTimeout(completionTimerRef.current);
      }
    };
  }, []);

  const triggerCompletionPulse = () => {
    setJustCompleted(true);
    if (completionTimerRef.current) {
      clearTimeout(completionTimerRef.current);
    }
    completionTimerRef.current = setTimeout(() => {
      setJustCompleted(false);
    }, 950);
  };

  const handleIncrement = () => {
    if (!canIncrement || !onUpdate) {
      return;
    }
    const nextProgress = Math.min(
      entry.progress + step,
      maxEpisodes ?? Infinity,
    );
    if (maxEpisodes !== null && nextProgress === maxEpisodes) {
      triggerCompletionPulse();
    }
    onUpdate(entry.id, { progress: nextProgress });
  };

  const handleDecrement = () => {
    if (!canDecrement || !onUpdate) {
      return;
    }
    onUpdate(entry.id, { progress: Math.max(0, entry.progress - step) });
  };

  const progressPercentage =
    maxEpisodes && maxEpisodes > 0
      ? Math.min(100, Math.round((entry.progress / maxEpisodes) * 100))
      : isCompleted
        ? 100
        : null;

  const progressBarWidth =
    progressPercentage !== null
      ? progressPercentage
      : entry.progress > 0
        ? 38
        : 0;

  const canOpenDetail = Boolean(onOpenDetail);
  const handlePosterClick = () => onOpenDetail?.(entry);
  const caseOrigin = isBook
    ? {}
    : {
        'data-cover': game ? game.id : getFilmCoverId(media),
        'data-out': isCaseOut || undefined,
      };

  const typeLabels: Record<MediaType, string> = {
    movie: t.common.formats.movie,
    tv: t.common.formats.tv,
    anime: t.common.formats.anime,
    book: manga ? t.common.formats.manga : t.common.formats.book,
    game: t.common.formats.game,
  };

  const statusLabels: Record<EntryStatus, string> = {
    watching: getWatchingLabel(media.type, t.common.statuses),
    completed: t.common.statuses.completed,
    planned: t.common.statuses.planned,
    dropped: t.common.statuses.dropped,
  };

  const posterAriaPrefix = !readOnly
    ? t.library.card.viewDetailsAriaPrefix
    : hasReview
      ? t.library.card.readNoteAriaPrefix
      : t.landing.catalogSection.detailsAriaPrefix;
  const posterAriaLabel = canOpenDetail
    ? `${posterAriaPrefix} ${media.title}`
    : media.title;

  const progressText =
    maxEpisodes !== null
      ? `${entry.progress}/${maxEpisodes}`
      : `${entry.progress} ${
          manga
            ? t.books.chaptersShort
            : isBook
              ? t.books.pagesShort
              : t.library.card.episodesShort
        }`;

  if (variant === 'gallery') {
    return (
      <article className="group flex min-w-0 flex-col gap-2">
        <div
          className={`relative aspect-[2/3] w-full overflow-hidden rounded-2xl border bg-surface transition-all duration-300 group-hover:-translate-y-1 ${
            justCompleted
              ? 'border-[#EAB34B] ring-2 ring-[#EAB34B]/70'
              : 'border-line shadow-sm group-hover:border-accent-bright/55 group-hover:shadow-xl dark:border-line/80 dark:shadow-xs dark:group-hover:shadow-[0_18px_36px_-18px_rgba(0,0,0,0.65)]'
          }`}
        >
          {/* Specular top edge highlight on hover */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-20 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />

          {/* Completion celebratory pulse veil */}
          {justCompleted ? (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0.55 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-[#34D399]/35 via-[#EAB34B]/20 to-transparent"
            />
          ) : null}

          <button
            type="button"
            {...caseOrigin}
            disabled={!canOpenDetail}
            onClick={handlePosterClick}
            aria-label={posterAriaLabel}
            className={`relative block h-full w-full text-left data-[out]:invisible ${
              canOpenDetail
                ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent'
                : 'cursor-default'
            }`}
          >
            {game ? (
              <GameCaseFront game={game} />
            ) : (
              <PosterImage
                src={media.posterUrl}
                alt={media.title}
                fill
                sizes="(min-width: 1560px) 14vw, (min-width: 1024px) 17vw, (min-width: 760px) 24vw, (min-width: 540px) 32vw, 48vw"
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                seed={media.externalId}
              />
            )}

            {/* Subtle bottom vignette for legibility */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/70 via-black/20 to-transparent"
            />
          </button>

          {/* On a narrow card, whatever does not fit goes to a second line. */}
          <div
            className={`pointer-events-none absolute inset-x-2 z-10 flex flex-wrap items-center justify-end gap-1 ${
              // Under the printed band of a case, not over its name.
              game ? 'top-[12%]' : 'top-2'
            }`}
          >
            {/* Top-left: ultra-clean format badge in dark velvet glass */}
            {game ? null : (
              <span className="velvet-glass-dark mr-auto inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2 text-xs font-semibold tracking-wide text-[#FFFFFA]/95">
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${FORMAT_DOT_CLASSES[getMediaFormat(media)]}`}
                />
                <span>{typeLabels[media.type]}</span>
              </span>
            )}

            {/* Top-right: Champagne Gold score seal + subtle review micro-icon */}
            {entry.score !== null ? (
              <span className="velvet-glass-dark inline-flex h-6 shrink-0 items-center gap-0.5 rounded-full border-[#EAB34B]/40 px-2 text-xs font-bold leading-none tabular-nums text-[#EAB34B]">
                ★ {entry.score}
              </span>
            ) : null}

            {hasReview ? (
              readOnly && onOpenDetail ? (
                <button
                  type="button"
                  onClick={() => onOpenDetail(entry)}
                  aria-label={`${t.library.card.readNoteAriaPrefix} ${media.title}`}
                  title={t.library.card.hasReviewTooltip}
                  className="pointer-events-auto inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-[#DF5B72]/80 bg-[#912F40]/92 px-2 text-xs font-semibold leading-none text-[#FFFFFA] shadow-md backdrop-blur-md transition hover:border-[#FFFFFA]/60 hover:bg-[#A9394C]"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                    className="h-3 w-3 shrink-0"
                  >
                    <path
                      d="M3.5 4.75h9M3.5 8h9M3.5 11.25h5.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>{t.library.card.reviewBadge}</span>
                </button>
              ) : (
                <span
                  title={t.library.card.hasReviewTooltip}
                  className="velvet-glass-dark inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-white/25 text-[#FFFFFA]"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                    className="h-3 w-3"
                  >
                    <path
                      d="M3.5 4.75h9M3.5 8h9M3.5 11.25h5.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              )
            ) : null}

            {showsFavorite ? (
              <FavoriteMark className="h-6 w-6 shadow-md" />
            ) : null}
          </div>

          {/* Editable Quick Controls */}
          {!readOnly ? (
            <>
              {/* Desktop: slides up smoothly on hover / focus-within */}
              <div className="pointer-events-none absolute inset-x-2 bottom-2.5 z-20 hidden translate-y-2 opacity-0 transition-all duration-200 ease-out group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 md:block">
                <div
                  className={`velvet-glass-dark pointer-events-auto flex h-11 items-center gap-1 rounded-xl border-white/25 px-1.5 ${
                    isSingle ? 'justify-center' : 'justify-between'
                  }`}
                >
                  {isSingle ? null : (
                    <>
                      <button
                        type="button"
                        disabled={!canDecrement}
                        onClick={handleDecrement}
                        aria-label={`${decrementAriaPrefix} ${media.title}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/15 text-xs font-bold text-[#FFFFFA] transition hover:border-white/35 hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        −
                      </button>

                      <motion.span
                        key={entry.progress}
                        initial={{ y: -3, opacity: 0.65 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={SPRING_SNAPPY}
                        className="min-w-0 truncate px-1 text-xs font-semibold tabular-nums text-[#FFFFFA]"
                      >
                        {progressText}
                      </motion.span>
                    </>
                  )}

                  <div className="flex shrink-0 items-center gap-1">
                    {isSingle && !canIncrement ? null : (
                      <button
                        type="button"
                        disabled={!canIncrement}
                        onClick={handleIncrement}
                        aria-label={`${incrementAriaPrefix} ${media.title}`}
                        className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-[#DF5B72]/50 bg-[#912F40] px-2 text-xs font-bold leading-none text-[#FFFFFA] shadow-xs transition hover:bg-[#A9394C] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        {incrementLabel}
                      </button>
                    )}

                    {onOpenDetail ? (
                      <button
                        type="button"
                        onClick={() => onOpenDetail(entry)}
                        aria-label={`${t.library.card.openDetailsAriaPrefix} ${media.title}`}
                        title={t.library.card.detailsTooltip}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/15 text-xs font-semibold leading-none text-[#FFFFFA] transition hover:border-white/35 hover:bg-white/25"
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 16 16"
                          fill="none"
                          className="h-3 w-3 shrink-0"
                        >
                          <path
                            d="M11.3 2.7a1.5 1.5 0 0 1 2.12 2.12L6.2 12.05l-3.1.85.85-3.1L11.3 2.7Z"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Mobile / Touch (< md): tactile +1 button + clear edit button */}
              <div className="absolute bottom-2.5 right-2 z-20 flex items-center gap-1.5 md:hidden">
                {canIncrement && !isCompleted ? (
                  <button
                    type="button"
                    onClick={handleIncrement}
                    aria-label={`${incrementAriaPrefix} ${media.title}`}
                    className="inline-flex h-10 min-w-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-[#912F40]/95 px-2.5 text-xs font-bold leading-none text-[#FFFFFA] shadow-md backdrop-blur-md active:scale-95"
                  >
                    {incrementLabel}
                  </button>
                ) : isSingle ? null : (
                  <span className="velvet-glass-dark pointer-events-none inline-flex h-10 items-center rounded-xl border-white/25 px-2 text-xs font-semibold tabular-nums text-[#FFFFFA]">
                    {progressText}
                  </span>
                )}

                {onOpenDetail ? (
                  <button
                    type="button"
                    onClick={() => onOpenDetail(entry)}
                    aria-label={`${t.library.card.openDetailsAriaPrefix} ${media.title}`}
                    title={t.library.card.detailsTooltip}
                    className="velvet-glass-dark inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-white/25 text-[#FFFFFA] shadow-md active:scale-95"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 16 16"
                      fill="none"
                      className="h-3.5 w-3.5"
                    >
                      <path
                        d="M11.3 2.7a1.5 1.5 0 0 1 2.12 2.12L6.2 12.05l-3.1.85.85-3.1L11.3 2.7Z"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                ) : null}
              </div>
            </>
          ) : null}

          {/* Continuous flush bottom progress track */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[3px] bg-white/15">
            <div
              className={`h-full transition-all duration-500 ease-out ${
                isCompleted
                  ? 'bg-gradient-to-r from-[#912F40] via-[#DF5B72] to-[#EAB34B]'
                  : 'bg-gradient-to-r from-[#912F40] to-[#DF5B72]'
              }`}
              style={{ width: `${progressBarWidth}%` }}
            />
          </div>
        </div>

        {/* Clean 2-line minimalist editorial footer (zero form controls) */}
        <div className="flex min-w-0 flex-col gap-0.5 px-0.5">
          {canOpenDetail ? (
            <button
              type="button"
              onClick={() => onOpenDetail?.(entry)}
              title={media.title}
              className="line-clamp-1 min-w-0 text-left font-display text-sm font-semibold leading-snug text-ink transition hover:text-accent-bright focus-visible:outline-none focus-visible:underline"
            >
              {media.title}
            </button>
          ) : (
            <h3
              title={media.title}
              className="line-clamp-1 min-w-0 font-display text-sm font-semibold leading-snug text-ink"
            >
              {media.title}
            </h3>
          )}

          <div className="flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT_CLASSES[entry.status]}`}
            />
            <span className="min-w-0 truncate">
              {statusLabels[entry.status]}
              {media.releaseYear ? ` · ${media.releaseYear}` : ''}
              {!isSingle && (maxEpisodes !== null || entry.progress > 0)
                ? ` · ${progressText}`
                : ''}
            </span>
          </div>
        </div>
      </article>
    );
  }

  // Editorial Strip (Compact Mode)
  return (
    <article
      className={`velvet-surface group flex h-full min-w-0 items-center gap-3 rounded-2xl p-2.5 transition-all duration-200 sm:gap-3.5 sm:p-3 ${
        justCompleted
          ? 'border-[#EAB34B] ring-2 ring-[#EAB34B]/55'
          : 'hover:border-line-strong'
      }`}
    >
      {/* Crisp compact poster */}
      <button
        type="button"
        {...caseOrigin}
        disabled={!canOpenDetail}
        onClick={handlePosterClick}
        aria-label={posterAriaLabel}
        className={`relative aspect-[2/3] w-11 shrink-0 overflow-hidden rounded-lg border border-line bg-elevated text-left data-[out]:invisible sm:w-12 ${
          canOpenDetail
            ? 'cursor-pointer transition group-hover:border-accent-bright/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
            : 'cursor-default'
        }`}
      >
        <PosterImage
          src={media.posterUrl}
          alt={media.title}
          fill
          sizes="48px"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          seed={media.externalId}
        />
      </button>

      {/* Center info + thin progress bar */}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 overflow-hidden">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT_CLASSES[entry.status]}`}
          />
          {canOpenDetail ? (
            <button
              type="button"
              onClick={() => onOpenDetail?.(entry)}
              title={media.title}
              className="min-w-0 flex-1 truncate text-left font-display text-sm font-semibold leading-tight text-ink transition hover:text-accent-bright focus-visible:outline-none focus-visible:underline"
            >
              {media.title}
            </button>
          ) : (
            <h3
              title={media.title}
              className="min-w-0 flex-1 truncate font-display text-sm font-semibold leading-tight text-ink"
            >
              {media.title}
            </h3>
          )}
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
          <span className="shrink-0 font-medium text-ink-secondary">
            {typeLabels[media.type]}
          </span>
          <span className="truncate">{statusLabels[entry.status]}</span>
          {media.releaseYear ? (
            <span className="shrink-0 tabular-nums">· {media.releaseYear}</span>
          ) : null}
          {entry.score !== null ? (
            <span className="inline-flex shrink-0 items-center rounded border border-gold/30 bg-gold-soft px-1.5 py-0.5 text-xs font-bold leading-none tabular-nums text-gold sm:hidden">
              ★ {entry.score}
            </span>
          ) : null}
          {hasReview ? (
            <span
              title={t.library.card.hasReviewTooltip}
              className="inline-flex shrink-0 items-center rounded border border-accent/30 bg-accent-soft px-1.5 py-0.5 text-xs font-semibold leading-none text-accent-bright"
            >
              {t.library.card.reviewBadge}
            </span>
          ) : null}
          {showsFavorite ? <FavoriteMark className="h-5 w-5" /> : null}
        </div>

        {isSingle ? null : (
          <div className="flex min-w-0 items-center gap-2">
            <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-subtle">
              <div
                className={`h-full rounded-full transition-all duration-500 ease-out ${
                  isCompleted
                    ? 'bg-gradient-to-r from-[#912F40] via-[#DF5B72] to-[#EAB34B]'
                    : 'bg-gradient-to-r from-[#912F40] to-[#DF5B72]'
                }`}
                style={{ width: `${progressBarWidth}%` }}
              />
            </div>
            <motion.span
              key={entry.progress}
              initial={{ opacity: 0.6 }}
              animate={{ opacity: 1 }}
              className="shrink-0 text-xs font-semibold tabular-nums text-ink-secondary"
            >
              {progressText}
            </motion.span>
          </div>
        )}
      </div>

      {/* Right actions block (well-aligned, never cramped at 360px) */}
      <div className="flex shrink-0 items-center gap-1.5">
        {entry.score !== null ? (
          <span className="hidden h-8 shrink-0 items-center rounded-xl border border-gold/30 bg-gold-soft px-2.5 text-xs font-bold leading-none tabular-nums text-gold sm:inline-flex">
            ★ {entry.score}
          </span>
        ) : null}

        {!readOnly ? (
          <>
            {isSingle ? null : (
              <button
                type="button"
                disabled={!canDecrement}
                onClick={handleDecrement}
                aria-label={`${decrementAriaPrefix} ${media.title}`}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-elevated text-xs font-bold leading-none text-ink transition hover:border-accent-bright/60 hover:bg-surface disabled:cursor-not-allowed disabled:opacity-35"
              >
                −
              </button>
            )}
            {isSingle && !canIncrement ? null : (
              <button
                type="button"
                disabled={!canIncrement}
                onClick={handleIncrement}
                aria-label={`${incrementAriaPrefix} ${media.title}`}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-accent px-2.5 text-xs font-bold leading-none text-accent-ink shadow-xs transition hover:bg-accent-hover active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
              >
                {incrementLabel}
              </button>
            )}
            {onOpenDetail ? (
              <button
                type="button"
                onClick={() => onOpenDetail(entry)}
                aria-label={`${t.library.card.openDetailsAriaPrefix} ${media.title}`}
                title={t.library.card.detailsTooltip}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-line-strong bg-elevated text-xs font-semibold text-ink transition hover:border-accent-bright/60 hover:bg-surface sm:w-auto sm:px-2.5"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  fill="none"
                  className="h-3.5 w-3.5 shrink-0"
                >
                  <path
                    d="M11.3 2.7a1.5 1.5 0 0 1 2.12 2.12L6.2 12.05l-3.1.85.85-3.1L11.3 2.7Z"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="hidden sm:inline">{t.library.card.edit}</span>
              </button>
            ) : null}
          </>
        ) : hasReview && onOpenDetail ? (
          <button
            type="button"
            onClick={() => onOpenDetail(entry)}
            aria-label={`${t.library.card.readNoteAriaPrefix} ${media.title}`}
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-accent-bright/55 bg-accent-soft px-2.5 text-xs font-semibold leading-none whitespace-nowrap text-accent-bright transition hover:border-accent-bright hover:bg-accent hover:text-accent-ink"
          >
            {t.library.card.readReview}
          </button>
        ) : null}
      </div>
    </article>
  );
}
