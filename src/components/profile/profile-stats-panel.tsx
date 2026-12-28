'use client';

import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import { CINEMA_EASE } from '@/components/shared/motion-primitives';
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

function Metric({
  label,
  value,
  hint,
  valueClass = 'text-ink',
  className = '',
}: {
  label: string;
  value: ReactNode;
  hint: string;
  valueClass?: string;
  className?: string;
}) {
  return (
    <div className={`min-w-0 bg-surface p-4 sm:p-6 ${className}`}>
      <p className="truncate text-sm font-medium text-ink-secondary">{label}</p>
      <p
        className={`mt-2 truncate font-display text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl ${valueClass}`}
      >
        {value}
      </p>
      <p className="mt-1.5 truncate text-xs tabular-nums text-ink-muted">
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
    <div className="min-w-0 bg-surface p-4 sm:p-6">
      <h2 className="font-display text-base font-bold tracking-tight text-ink">
        {title}
      </h2>

      <div aria-hidden="true" className="mt-5 flex h-2.5 gap-0.5">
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

      <dl className="mt-4 divide-y divide-line/60 text-sm">
        {rows.map(({ key, label, count, colorClass }) => (
          <div key={key} className="flex min-w-0 items-center gap-2.5 py-2.5">
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${colorClass}`}
            />
            <dt className="min-w-0 flex-1 truncate text-ink-secondary">
              {label}
            </dt>
            <dd className="flex shrink-0 items-baseline tabular-nums">
              <span className="font-bold text-ink">{count}</span>
              <span className="w-12 text-right text-xs text-ink-muted">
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
    <div className="flex min-w-0 flex-col bg-surface p-4 sm:p-6 md:col-span-2 xl:col-span-1">
      <div className="flex min-w-0 items-baseline justify-between gap-2">
        <h2 className="truncate font-display text-base font-bold tracking-tight text-ink">
          {copy.scoreDistTitle}
        </h2>
        <span className="shrink-0 text-xs tabular-nums whitespace-nowrap text-ink-muted">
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
        className="mt-5 grid min-h-48 flex-1 grid-cols-[repeat(10,minmax(0,1fr))]"
      >
        {buckets.map(({ score, count }, index) => (
          <div
            key={score}
            title={describe(score, count)}
            className="group flex min-w-0 flex-col items-center"
          >
            <div className="flex w-full flex-1 flex-col items-center justify-end border-b border-line-strong">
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
                    className="w-3/5 max-w-6 origin-bottom rounded-t bg-gold transition-[filter] group-hover:brightness-115"
                    style={{ height: `${(count / highestCount) * 80}%` }}
                  />
                </>
              ) : null}
            </div>
            <span
              className={`pt-2 text-xs tabular-nums ${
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
      className="velvet-surface min-w-0 overflow-hidden rounded-3xl"
    >
      {/* The gaps show the line colour behind the cells. */}
      <div className="grid min-w-0 grid-cols-[repeat(2,minmax(0,1fr))] gap-px bg-line lg:grid-cols-[repeat(5,minmax(0,1fr))]">
        <Metric
          label={copy.totalTitles}
          value={format(totalEntries)}
          hint={copy.inUnifiedLibrary}
        />
        <Metric
          label={copy.completed}
          value={format(byStatus.completed)}
          valueClass="text-status-completed"
          hint={`${computePercentage(byStatus.completed, totalEntries)}% ${copy.ofTotal}`}
        />
        <Metric
          label={copy.moviesWatched}
          value={format(stats.totalMoviesWatched)}
          hint={`${copy.moviesOf} ${format(byType.movie)} ${copy.inUnifiedLibrary}`}
        />
        <Metric
          label={copy.episodesWatched}
          value={format(stats.totalEpisodesWatched)}
          hint={copy.accumulatedProgress}
        />
        <Metric
          label={copy.averageScore}
          value={
            stats.averageScore === null ? (
              '—'
            ) : (
              <>
                ★ {stats.averageScore.toFixed(1)}
                <span className="ml-1.5 font-sans text-sm font-medium tracking-normal text-ink-secondary">
                  / 10
                </span>
              </>
            )
          }
          valueClass="text-gold"
          hint={`${format(stats.ratedCount)} ${
            stats.ratedCount === 1 ? copy.ratedSingular : copy.ratedPlural
          }`}
          className="col-span-2 bg-gradient-to-b from-gold-soft to-transparent lg:col-span-1"
        />
      </div>

      <div className="grid min-w-0 gap-px border-t border-line bg-line md:grid-cols-[repeat(2,minmax(0,1fr))] xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)]">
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
