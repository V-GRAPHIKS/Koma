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
  score:
    'M10 3l2.1 4.5 4.9.6-3.6 3.3 1 4.8L10 13.8l-4.4 2.4 1-4.8L3 8.1l4.9-.6z',
};

function Metric({
  icon,
  label,
  value,
  hint,
  valueClass = 'text-ink',
  iconClass = 'bg-elevated text-ink-secondary',
  className = '',
}: {
  icon: keyof typeof METRIC_ICONS;
  label: string;
  value: ReactNode;
  hint: string;
  valueClass?: string;
  iconClass?: string;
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
      <div className="grid min-w-0 grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-4 md:grid-cols-[repeat(6,minmax(0,1fr))] xl:grid-cols-[repeat(5,minmax(0,1fr))] xl:gap-5">
        <Metric
          icon="titles"
          className="md:col-span-2 xl:col-span-1"
          label={copy.totalTitles}
          value={format(totalEntries)}
          hint={copy.inUnifiedLibrary}
        />
        <Metric
          icon="completed"
          className="md:col-span-2 xl:col-span-1"
          label={copy.completed}
          value={format(byStatus.completed)}
          valueClass="text-status-completed"
          iconClass="bg-status-completed-soft text-status-completed"
          hint={`${computePercentage(byStatus.completed, totalEntries)}% ${copy.ofTotal}`}
        />
        <Metric
          icon="movies"
          className="md:col-span-2 xl:col-span-1"
          label={copy.moviesWatched}
          value={format(stats.totalMoviesWatched)}
          hint={`${copy.moviesOf} ${format(byType.movie)} ${copy.inUnifiedLibrary}`}
        />
        <Metric
          icon="episodes"
          className="md:col-span-3 xl:col-span-1"
          label={copy.episodesWatched}
          value={format(stats.totalEpisodesWatched)}
          hint={copy.accumulatedProgress}
        />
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
          className="col-span-2 border-gold/50 bg-gradient-to-br from-gold-soft to-transparent md:col-span-3 xl:col-span-1"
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
                    count: byType.book,
                    colorClass: 'bg-format-book',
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
              label: statuses.watching,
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
