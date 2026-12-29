'use client';

import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import { CINEMA_EASE } from '@/components/shared/motion-primitives';
import { BOOKS_IN_LIBRARY } from '@/lib/books/library-support';
import { GAMES_IN_LIBRARY } from '@/lib/games/library-support';
import type { UserProfileStatsDTO } from '@/types/media';

interface ProfileStatsPanelProps {
  stats: UserProfileStatsDTO;
}

function computePercentage(part: number, total: number): number {
  if (total <= 0 || part <= 0) {
    return 0;
  }
  return Math.round((part / total) * 100);
}

const CARD_CLASS = 'velvet-surface min-w-0 rounded-2xl border-line-strong';
const METRIC_PADDING = 'p-5 sm:p-6 xl:p-7';
const PANEL_PADDING = 'p-5 xl:px-7';

const METRIC_ICONS = {
  titles: 'M4 3.5v13M8 3.5v13M12 3.5h3.5v13H12z',
  completed: 'M4 10.5l4 4 8-9',
  movies: 'M3 5.5h14v10H3zM3 9h14M7 5.5 5.5 9M12 5.5 10.5 9',
  episodes: 'M3 4.5h14v9.5H3zM7 17h6M8.5 7v4.5l3.75-2.25z',
  games: 'M6.5 6h7a4 4 0 0 1 3.9 4.9l-.5 2.2a1.9 1.9 0 0 1-3.3.7L12.3 12H7.7l-1.3 1.8a1.9 1.9 0 0 1-3.3-.7l-.5-2.2A4 4 0 0 1 6.5 6zM7 8v2.5M5.7 9.2h2.6M13 9.2h.01',
  books: 'M10 5.5C8.5 4.3 6 4 3 4v11c3 0 5.5.3 7 1.5M10 5.5C11.5 4.3 14 4 17 4v11c-3 0-5.5.3-7 1.5M10 5.5v11',
  manga: 'M3 4h14v9H9.5L6 16.5V13H3zM6.5 7.2h7M6.5 9.8h4',
  score:
    'M10 3l2.1 4.5 4.9.6-3.6 3.3 1 4.8L10 13.8l-4.4 2.4 1-4.8L3 8.1l4.9-.6z',
};

function Metric({
  icon,
  label,
  value,
  hint,
  valueClass = 'text-ink',
  iconClass,
  className = '',
}: {
  icon: keyof typeof METRIC_ICONS;
  label: string;
  value: ReactNode;
  hint: string;
  valueClass?: string;
  iconClass: string;
  className?: string;
}) {
  return (
    <div className={`${CARD_CLASS} ${METRIC_PADDING} ${className}`}>
      <div className="flex min-w-0 items-center justify-between gap-2">
        <p className="min-w-0 text-sm font-medium leading-snug text-ink-secondary">
          {label}
        </p>
        <span
          aria-hidden="true"
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
        >
          <svg viewBox="0 0 20 20" fill="none" className="h-[18px] w-[18px]">
            <path
              d={METRIC_ICONS[icon]}
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </div>
      <p
        className={`mt-5 truncate font-display text-4xl font-extrabold tracking-tight tabular-nums 2xl:text-5xl ${valueClass}`}
      >
        {value}
      </p>
      <p className="mt-2 truncate text-sm tabular-nums text-ink-muted">
        {hint}
      </p>
    </div>
  );
}

interface BreakdownRow {
  key: string;
  label: string;
  count: number;
  colorClass: string;
}

/** How the library splits: one bar for the whole, then a row for each part. */
function Breakdown({
  title,
  rows,
  total,
}: {
  title: string;
  rows: BreakdownRow[];
  total: number;
}) {
  const visibleRows = rows.filter(({ count }) => count > 0);

  return (
    <div className={`${CARD_CLASS} ${PANEL_PADDING}`}>
      <h2 className="font-display text-lg font-bold tracking-tight text-ink">
        {title}
      </h2>

      <div aria-hidden="true" className="mt-4 flex h-3 gap-1">
        {visibleRows.length === 0 ? (
          <div className="h-full w-full rounded-sm bg-subtle" />
        ) : (
          visibleRows.map(({ key, label, count, colorClass }, index) => (
            <motion.div
              key={key}
              title={`${label}: ${count} (${computePercentage(count, total)}%)`}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{
                duration: 0.65,
                delay: index * 0.08,
                ease: CINEMA_EASE,
              }}
              style={{ flexGrow: count }}
              className={`h-full min-w-1.5 basis-0 origin-left first:rounded-l-full last:rounded-r-full ${colorClass}`}
            />
          ))
        )}
      </div>

      <dl className="mt-2.5 divide-y divide-line text-sm sm:text-base">
        {rows.map(({ key, label, count, colorClass }) => (
          <div key={key} className="flex min-w-0 items-center gap-3 py-2.5 last:pb-0">
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${colorClass}`}
            />
            <dt className="min-w-0 flex-1 truncate text-ink-secondary">
              {label}
            </dt>
            <dd className="flex shrink-0 items-baseline tabular-nums">
              <span className="font-bold text-ink">{count}</span>
              <span className="w-14 text-right text-sm text-ink-muted">
                {computePercentage(count, total)}%
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function ScoreHistogram({ stats }: ProfileStatsPanelProps) {
  const { t } = useI18n();
  const copy = t.publicProfile.stats;
  const buckets = stats.scoreDistribution;
  const highestCount = Math.max(1, ...buckets.map(({ count }) => count));
  const describe = (score: number, count: number) =>
    `${copy.scoreTooltipLabel} ${score}/10: ${count} ${
      count === 1 ? copy.titleSingular : copy.titlePlural
    }`;
  const summary = buckets
    .filter(({ count }) => count > 0)
    .map(({ score, count }) => describe(score, count))
    .join(', ');

  return (
    <div className={`${CARD_CLASS} ${PANEL_PADDING} flex flex-col md:col-span-2 xl:col-span-1`}>
      <div className="flex min-w-0 items-baseline justify-between gap-2">
        <h2 className="truncate font-display text-lg font-bold tracking-tight text-ink">
          {copy.scoreDistTitle}
        </h2>
        <span className="shrink-0 text-sm tabular-nums whitespace-nowrap text-ink-muted">
          {stats.ratedCount}{' '}
          {stats.ratedCount === 1
            ? copy.ratingsCountSingular
            : copy.ratingsCountLabel}
        </span>
      </div>

      <div
        role="img"
        aria-label={
          summary ? `${copy.histogramAria}. ${summary}` : copy.histogramAria
        }
        className="mt-4 grid min-h-44 flex-1 grid-cols-[repeat(10,minmax(0,1fr))] gap-1.5 sm:gap-2.5"
      >
        {buckets.map(({ score, count }, index) => (
          <div
            key={score}
            title={describe(score, count)}
            className="group flex min-w-0 flex-col items-center"
          >
            <div className="flex w-full max-w-12 flex-1 flex-col items-center justify-end overflow-hidden rounded-lg bg-elevated/70 transition-colors group-hover:bg-elevated">
              {count > 0 ? (
                <>
                  <span className="pb-1.5 text-sm font-bold tabular-nums text-ink">
                    {count}
                  </span>
                  {/* Room for the number above the tallest bar. */}
                  <motion.div
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{
                      duration: 0.65,
                      delay: index * 0.035,
                      ease: CINEMA_EASE,
                    }}
                    className="w-full origin-bottom rounded-t bg-gold transition-[filter] group-hover:brightness-115"
                    style={{ height: `${(count / highestCount) * 80}%` }}
                  />
                </>
              ) : null}
            </div>
            <span
              className={`pt-2 text-sm tabular-nums ${
                count > 0 ? 'font-semibold text-ink' : 'text-ink-muted'
              }`}
            >
              {score}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProfileStatsPanel({ stats }: ProfileStatsPanelProps) {
  const { t, intlLocale } = useI18n();
  const copy = t.publicProfile.stats;
  const { formats, statuses } = t.common;
  const { byType, byStatus, totalEntries } = stats;
  const format = (value: number) => value.toLocaleString(intlLocale);

  return (
    <section
      aria-label={copy.sectionAria}
      className="min-w-0 space-y-3 sm:space-y-4 xl:space-y-5"
    >
      <div className="grid min-w-0 grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-4 lg:grid-cols-[repeat(4,minmax(0,1fr))] xl:gap-5">
        <Metric
          icon="titles"
          iconClass="bg-format-anime-soft text-format-anime"
          label={copy.totalTitles}
          value={format(totalEntries)}
          hint={copy.inUnifiedLibrary}
        />
        <Metric
          icon="completed"
          label={copy.completed}
          value={format(byStatus.completed)}
          valueClass="text-status-completed"
          iconClass="bg-status-completed-soft text-status-completed"
          hint={`${computePercentage(byStatus.completed, totalEntries)}% ${copy.ofTotal}`}
        />
        <Metric
          icon="movies"
          iconClass="bg-format-movie-soft text-format-movie"
          label={copy.moviesWatched}
          value={format(stats.totalMoviesWatched)}
          hint={`${copy.moviesOf} ${format(byType.movie)} ${copy.inUnifiedLibrary}`}
        />
        <Metric
          icon="episodes"
          iconClass="bg-format-tv-soft text-format-tv"
          label={copy.episodesWatched}
          value={format(stats.totalEpisodesWatched)}
          hint={copy.accumulatedProgress}
        />
        {GAMES_IN_LIBRARY ? (
          <Metric
            icon="games"
            iconClass="bg-format-game-soft text-format-game"
            label={copy.gamesPlayed}
            value={format(stats.totalGamesPlayed)}
            hint={`${copy.moviesOf} ${format(byType.game)} ${copy.inUnifiedLibrary}`}
          />
        ) : null}
        {BOOKS_IN_LIBRARY ? (
          <>
            <Metric
              icon="books"
              iconClass="bg-format-book-soft text-format-book"
              label={copy.booksRead}
              value={format(stats.totalBooksRead)}
              hint={`${format(stats.totalPagesRead)} ${
                stats.totalPagesRead === 1 ? copy.pageSingular : copy.pagePlural
              }`}
            />
            <Metric
              icon="manga"
              iconClass="bg-format-manga-soft text-format-manga"
              label={copy.mangaRead}
              value={format(stats.totalMangaRead)}
              hint={`${format(stats.totalChaptersRead)} ${
                stats.totalChaptersRead === 1
                  ? copy.chapterSingular
                  : copy.chapterPlural
              }`}
            />
          </>
        ) : null}
        <Metric
          icon="score"
          label={copy.averageScore}
          value={
            stats.averageScore === null ? (
              '—'
            ) : (
              <>
                {stats.averageScore.toFixed(1)}
                <span className="ml-1.5 font-sans text-base font-medium tracking-normal text-ink-secondary">
                  / 10
                </span>
              </>
            )
          }
          valueClass="text-gold"
          iconClass="bg-gold-soft text-gold"
          hint={`${format(stats.ratedCount)} ${
            stats.ratedCount === 1 ? copy.ratedSingular : copy.ratedPlural
          }`}
          className="border-gold/50 bg-gradient-to-br from-gold-soft to-transparent"
        />
      </div>

      <div className="grid min-w-0 gap-3 sm:gap-4 md:grid-cols-[repeat(2,minmax(0,1fr))] xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)] xl:gap-5">
        <Breakdown
          title={copy.byFormatTitle}
          total={totalEntries}
          rows={[
            {
              key: 'movie',
              label: formats.movies,
              count: byType.movie,
              colorClass: 'bg-format-movie',
            },
            {
              key: 'tv',
              label: formats.tvPlural,
              count: byType.tv,
              colorClass: 'bg-format-tv',
            },
            {
              key: 'anime',
              label: formats.anime,
              count: byType.anime,
              colorClass: 'bg-format-anime',
            },
            ...(BOOKS_IN_LIBRARY
              ? [
                  {
                    key: 'book',
                    label: formats.books,
                    count: byType.book - stats.mangaCount,
                    colorClass: 'bg-format-book',
                  },
                  {
                    key: 'manga',
                    label: copy.manga,
                    count: stats.mangaCount,
                    colorClass: 'bg-format-manga',
                  },
                ]
              : []),
            ...(GAMES_IN_LIBRARY
              ? [
                  {
                    key: 'game',
                    label: formats.games,
                    count: byType.game,
                    colorClass: 'bg-format-game',
                  },
                ]
              : []),
          ]}
        />
        <Breakdown
          title={copy.byStatusTitle}
          total={totalEntries}
          rows={[
            {
              key: 'watching',
              label: copy.inProgress,
              count: byStatus.watching,
              colorClass: 'bg-status-watching',
            },
            {
              key: 'completed',
              label: statuses.completedPlural,
              count: byStatus.completed,
              colorClass: 'bg-status-completed',
            },
            {
              key: 'planned',
              label: statuses.plannedPlural,
              count: byStatus.planned,
              colorClass: 'bg-status-planned',
            },
            {
              key: 'dropped',
              label: statuses.droppedPlural,
              count: byStatus.dropped,
              colorClass: 'bg-status-abandoned',
            },
          ]}
        />
        <ScoreHistogram stats={stats} />
      </div>
    </section>
  );
}
