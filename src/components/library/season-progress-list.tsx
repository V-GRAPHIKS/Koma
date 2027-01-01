'use client';

import { useLayoutEffect, useRef } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import type { SeasonProgressItem } from '@/lib/media/tv-seasons';
import type { EntryStatus } from '@/types/media';

function isGenericSeasonName(name: string, seasonNumber: number): boolean {
  const normalized = name.trim().toLowerCase();
  return (
    normalized === `season ${seasonNumber}` ||
    normalized === `temporada ${seasonNumber}` ||
    normalized === `${seasonNumber}.ª temporada` ||
    normalized === `series ${seasonNumber}` ||
    normalized === `s${seasonNumber}` ||
    normalized === `t${seasonNumber}`
  );
}

export function SeasonProgressList({
  seasons,
  status,
  onMarkThrough,
  onUnmarkFrom,
}: {
  seasons: SeasonProgressItem[];
  status: EntryStatus;
  /** Marks this season and every one before it; omitted when read-only. */
  onMarkThrough?: (season: SeasonProgressItem) => void;
  /** Unmarks this season and every one after it; omitted when read-only. */
  onUnmarkFrom?: (season: SeasonProgressItem) => void;
}) {
  const { t } = useI18n();
  const isDropped = status === 'dropped';
  const listRef = useRef<HTMLUListElement | null>(null);

  // Opens on the current season, moving only this list and not the window.
  useLayoutEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>('[data-current="true"]');
    if (list && row) {
      list.scrollTop =
        row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
    }
  }, []);

  return (
    <ul
      ref={listRef}
      className="relative max-h-72 space-y-1.5 overflow-y-auto pr-0.5"
    >
      {seasons.map((season) => {
        const shortName = `${t.detailModal.seasons.shortPrefix}${season.seasonNumber}`;
        const isInProgress =
          season.isCurrent && !season.isCompleted && season.watchedInSeason > 0;
        // Dropped: green up to where the user stopped, orange from there on.
        const isLeftBehind = isDropped && !season.isCompleted;

        return (
          <li
            key={season.seasonNumber}
            data-current={season.isCurrent}
            className={`flex min-w-0 items-center justify-between gap-2.5 rounded-xl border px-3 py-2 transition ${
              season.isCompleted
                ? 'border-status-completed/30 bg-status-completed-soft/25'
                : isLeftBehind
                  ? 'border-status-abandoned/35 bg-status-abandoned-soft/50'
                  : isInProgress
                    ? 'border-status-watching/40 bg-status-watching-soft/40'
                    : 'border-line bg-surface/75'
            }`}
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 sm:flex-nowrap">
                <span className="shrink-0 text-xs font-bold text-ink">
                  {shortName}
                </span>
                {!isGenericSeasonName(season.name, season.seasonNumber) ? (
                  <span className="max-w-full truncate text-xs text-ink-secondary">
                    {season.name}
                  </span>
                ) : null}
                {season.airYear ? (
                  <span className="shrink-0 text-xs tabular-nums text-ink-muted">
                    {season.airYear}
                  </span>
                ) : null}
                {isInProgress && status === 'watching' ? (
                  <span className="shrink-0 text-xs font-semibold text-status-watching">
                    {t.common.statuses.watching}
                  </span>
                ) : null}
                {isLeftBehind && season.isCurrent ? (
                  <span className="shrink-0 text-xs font-semibold text-status-abandoned">
                    {t.common.statuses.dropped}
                  </span>
                ) : null}
              </div>
              <div
                className={`h-1.5 w-full overflow-hidden rounded-full transition-colors duration-300 ${
                  isLeftBehind ? 'bg-status-abandoned' : 'bg-subtle'
                }`}
              >
                <div
                  className={`h-full transition-all duration-300 ${
                    isLeftBehind ? '' : 'rounded-full'
                  } ${
                    season.isCompleted || isDropped
                      ? 'bg-status-completed'
                      : 'bg-status-watching'
                  }`}
                  style={{
                    width: `${Math.round(
                      (season.watchedInSeason / season.episodeCount) * 100,
                    )}%`,
                  }}
                />
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="text-xs font-semibold tabular-nums text-ink-secondary">
                {season.watchedInSeason} / {season.episodeCount}
              </span>
              {season.isCompleted && onUnmarkFrom ? (
                <button
                  type="button"
                  onClick={() => onUnmarkFrom(season)}
                  title={t.detailModal.seasons.unmarkFrom}
                  aria-label={`${t.detailModal.seasons.watched}. ${t.detailModal.seasons.unmarkFrom}: ${shortName}`}
                  className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-status-completed/35 bg-status-completed-soft px-2.5 text-xs font-semibold leading-none whitespace-nowrap text-status-completed transition hover:border-status-completed/80 active:scale-95"
                >
                  {t.detailModal.seasons.watched}
                  <span aria-hidden="true">✕</span>
                </button>
              ) : season.isCompleted ? (
                <span
                  role="img"
                  aria-label={`${t.detailModal.seasons.completedSeasonAriaPrefix} ${shortName}`}
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center text-status-completed"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                    className="h-4 w-4"
                  >
                    <path
                      d="M3.5 8.5l3 3 6-6.5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              ) : onMarkThrough ? (
                <button
                  type="button"
                  onClick={() => onMarkThrough(season)}
                  title={t.detailModal.seasons.markThrough}
                  aria-label={`${t.detailModal.seasons.mark}. ${t.detailModal.seasons.markThrough}: ${shortName}`}
                  className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-surface px-2.5 text-xs font-semibold leading-none whitespace-nowrap text-ink shadow-xs transition hover:border-status-completed/60 hover:bg-status-completed-soft hover:text-status-completed active:scale-95"
                >
                  {t.detailModal.seasons.mark}
                </button>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
