'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EntryCard, getWatchingLabel } from '@/components/library/entry-card';
import { EntryDetailModal } from '@/components/library/entry-detail-modal';
import { useI18n } from '@/components/providers/preferences-provider';
import { useLocalizedEntries } from '@/components/shared/use-localized-titles';
import {
  EmptyStateArt,
  SlidingTabPill,
} from '@/components/shared/motion-primitives';
import { SectionTabs } from '@/components/shared/section-tabs';
import { useSearchAllPages } from '@/components/shared/use-search-all-pages';
import {
  VirtualizedMediaGrid,
  type MediaGridViewMode,
} from '@/components/shared/virtualized-media-grid';
import {
  LIBRARY_SECTIONS,
  SECTION_TYPES,
  type SectionSummaries,
} from '@/lib/entries/library-sections';
import type {
  EntryStatus,
  MediaType,
  PublicProfileResponse,
  SiteSection,
  UserEntryDTO,
  UserProfileStatsDTO,
} from '@/types/media';

interface PublicLibrarySectionProps {
  username: string;
  stats: UserProfileStatsDTO;
  sections: SectionSummaries;
  initialSection: SiteSection;
  initialEntries: UserEntryDTO[];
  initialNextCursor: string | null;
}

type StatusFilter = 'all' | EntryStatus;
type TypeFilter = 'all' | MediaType;
type SortOption = 'updated_desc' | 'score_desc' | 'title_asc';

const STATUS_DOT_CLASSES: Record<StatusFilter, string> = {
  all: 'bg-accent-bright',
  watching: 'bg-status-watching',
  completed: 'bg-status-completed',
  planned: 'bg-status-planned',
  dropped: 'bg-status-abandoned',
};

function mapSortParams(option: SortOption): {
  sort: 'updated_at' | 'score' | 'title';
  order: 'asc' | 'desc';
} {
  if (option === 'score_desc') {
    return { sort: 'score', order: 'desc' };
  }
  if (option === 'title_asc') {
    return { sort: 'title', order: 'asc' };
  }
  return { sort: 'updated_at', order: 'desc' };
}

function SelectChevron() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
    >
      <path
        d="M4.5 6.25L8 9.75l3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PublicLibrarySection({
  username,
  stats,
  sections,
  initialSection,
  initialEntries,
  initialNextCursor,
}: PublicLibrarySectionProps) {
  const { t } = useI18n();
  const [entries, setEntries] = useState<UserEntryDTO[]>(initialEntries);
  const [nextCursor, setNextCursor] = useState<string | null>(
    initialNextCursor,
  );
  const [section, setSection] = useState<SiteSection>(initialSection);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [sortOption, setSortOption] = useState<SortOption>('updated_desc');
  const [viewMode, setViewMode] = useState<MediaGridViewMode>('gallery');
  const [localSearch, setLocalSearch] = useState('');
  const [isLoadingFilter, setIsLoadingFilter] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<UserEntryDTO | null>(null);

  const isInitialMountRef = useRef(true);
  const filterGenerationRef = useRef(0);
  const loadMoreAbortRef = useRef<AbortController | null>(null);
  const loadingCursorRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      loadMoreAbortRef.current?.abort();
    };
  }, []);

  const statusTabs: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: t.common.statuses.all },
    {
      value: 'watching',
      label: getWatchingLabel(SECTION_TYPES[section][0], t.common.statuses),
    },
    { value: 'completed', label: t.common.statuses.completedPlural },
    { value: 'planned', label: t.common.statuses.plannedPlural },
    { value: 'dropped', label: t.common.statuses.droppedPlural },
  ];

  const typeOptions: { value: TypeFilter; label: string }[] = [
    { value: 'all', label: t.common.formats.all },
    { value: 'movie', label: t.common.formats.movies },
    { value: 'tv', label: t.common.formats.tvPlural },
    { value: 'anime', label: t.common.formats.animePlural },
  ];

  const sortOptions: { value: SortOption; label: string }[] = [
    { value: 'updated_desc', label: t.common.sorts.recent },
    { value: 'score_desc', label: t.common.sorts.topScore },
    { value: 'title_asc', label: t.common.sorts.titleAsc },
  ];

  const buildQueryString = useCallback(
    (cursor?: string) => {
      const { sort, order } = mapSortParams(sortOption);
      const params = new URLSearchParams({
        sort,
        order,
        limit: '48',
        section,
      });

      if (statusFilter !== 'all') {
        params.set('status', statusFilter);
      }
      if (typeFilter !== 'all') {
        params.set('type', typeFilter);
      }
      if (cursor) {
        params.set('cursor', cursor);
      }

      return params.toString();
    },
    [section, sortOption, statusFilter, typeFilter],
  );

  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }

    filterGenerationRef.current += 1;
    loadMoreAbortRef.current?.abort();
    loadMoreAbortRef.current = null;
    loadingCursorRef.current = null;
    setIsLoadingMore(false);

    const controller = new AbortController();
    setIsLoadingFilter(true);
    setFetchError(null);

    void (async () => {
      try {
        const response = await fetch(
          `/api/users/${encodeURIComponent(username)}?${buildQueryString()}`,
          { signal: controller.signal },
        );

        if (!response.ok) {
          setFetchError(t.publicProfile.section.refreshError);
          return;
        }

        const data = (await response.json()) as PublicProfileResponse;
        setEntries(data.entries.items);
        setNextCursor(data.entries.nextCursor);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setFetchError(t.publicProfile.section.networkError);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingFilter(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [
    buildQueryString,
    t.publicProfile.section.networkError,
    t.publicProfile.section.refreshError,
    username,
  ]);

  const handleLoadMore = useCallback(() => {
    if (
      !nextCursor ||
      isLoadingMore ||
      isLoadingFilter ||
      loadingCursorRef.current === nextCursor
    ) {
      return;
    }

    const cursorToLoad = nextCursor;
    const generationAtStart = filterGenerationRef.current;
    const controller = new AbortController();
    loadMoreAbortRef.current?.abort();
    loadMoreAbortRef.current = controller;
    loadingCursorRef.current = cursorToLoad;
    setIsLoadingMore(true);

    void (async () => {
      try {
        const response = await fetch(
          `/api/users/${encodeURIComponent(username)}?${buildQueryString(cursorToLoad)}`,
          { signal: controller.signal },
        );

        if (
          controller.signal.aborted ||
          generationAtStart !== filterGenerationRef.current
        ) {
          return;
        }

        if (!response.ok) {
          setFetchError(t.publicProfile.section.loadMoreError);
          return;
        }

        const data = (await response.json()) as PublicProfileResponse;
        if (generationAtStart !== filterGenerationRef.current) {
          return;
        }

        setEntries((prev) => {
          const seen = new Set(prev.map((item) => item.id));
          const merged = [...prev];
          for (const incoming of data.entries.items) {
            if (!seen.has(incoming.id)) {
              merged.push(incoming);
            }
          }
          return merged;
        });
        setNextCursor(data.entries.nextCursor);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        if (generationAtStart === filterGenerationRef.current) {
          setFetchError(t.publicProfile.section.loadMoreError);
        }
      } finally {
        if (generationAtStart === filterGenerationRef.current) {
          loadingCursorRef.current = null;
          setIsLoadingMore(false);
        }
      }
    })();
  }, [
    buildQueryString,
    isLoadingFilter,
    isLoadingMore,
    nextCursor,
    t.publicProfile.section.loadMoreError,
    username,
  ]);

  const localizedEntries = useLocalizedEntries(entries);
  const visibleEntries = useMemo(() => {
    const query = localSearch.trim().toLowerCase();
    if (!query) {
      return localizedEntries;
    }
    // Found by the title that shows and by the one that is saved.
    return localizedEntries.filter((entry, index) =>
      [entry.media.title, entries[index].media.title].some((title) =>
        title.toLowerCase().includes(query),
      ),
    );
  }, [entries, localizedEntries, localSearch]);

  useSearchAllPages({
    query: localSearch,
    hasMatches: visibleEntries.length > 0,
    nextCursor,
    isLoading: isLoadingFilter || isLoadingMore,
    onLoadMore: handleLoadMore,
  });

  const tabCount = (tab: StatusFilter): number => {
    return sections[section].statusCounts[tab];
  };

  const handleSectionChange = (next: SiteSection) => {
    if (next === section) {
      return;
    }
    setSection(next);
    setStatusFilter('all');
    setTypeFilter('all');
    setLocalSearch('');
  };

  return (
    <section className="min-w-0 space-y-4">
      <div className="flex min-w-0 items-center gap-2.5 border-b border-line pb-3">
        <h2 className="truncate font-display text-lg font-extrabold tracking-tight text-ink sm:text-xl">
          {t.publicProfile.librarySectionTitle}
        </h2>
        <span className="inline-flex h-6 shrink-0 items-center rounded-lg border border-line bg-surface px-2 text-xs font-semibold tabular-nums text-ink-secondary">
          {visibleEntries.length}
        </span>
      </div>

      {LIBRARY_SECTIONS.length > 1 ? (
        <div className="overflow-hidden rounded-2xl border border-line">
          <SectionTabs
            active={section}
            sections={LIBRARY_SECTIONS}
            onSelect={handleSectionChange}
          />
        </div>
      ) : null}

      {/* Unified Floating Toolbar */}
      <div className="velvet-surface flex min-w-0 flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between xl:px-4">
        <div
          role="tablist"
          aria-label={t.publicProfile.section.tabsAria}
          className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto"
        >
          {statusTabs.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.value)}
                className={`relative inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold leading-none whitespace-nowrap transition ${
                  active
                    ? 'text-accent-ink'
                    : 'border border-line bg-canvas/50 text-ink-secondary hover:border-line-strong hover:bg-elevated/60 hover:text-ink'
                }`}
              >
                {active ? (
                  <SlidingTabPill
                    layoutId="public-profile-status-pill"
                    className="absolute inset-0 rounded-xl bg-accent shadow-xs"
                  />
                ) : null}
                <span
                  className={`relative z-10 h-1.5 w-1.5 shrink-0 rounded-full ${
                    active ? 'bg-accent-ink' : STATUS_DOT_CLASSES[tab.value]
                  }`}
                />
                <span className="relative z-10">{tab.label}</span>
                <span
                  className={`relative z-10 rounded-full px-1.5 py-0.5 text-xs tabular-nums ${
                    active
                      ? 'bg-black/20 text-accent-ink'
                      : 'bg-elevated text-ink-muted'
                  }`}
                >
                  {tabCount(tab.value)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-0 w-full sm:w-48">
            <input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              value={localSearch}
              onChange={(event) => setLocalSearch(event.target.value)}
              placeholder={t.publicProfile.section.filterPlaceholder}
              aria-label={t.publicProfile.section.filterAria}
              className={`h-9 w-full min-w-0 rounded-xl border border-line-strong bg-surface pl-3 text-xs text-ink shadow-xs placeholder:text-ink-muted transition focus:border-accent-bright focus:outline-none dark:bg-canvas ${
                localSearch.length > 0 ? 'pr-8' : 'pr-3'
              }`}
            />
            {localSearch.length > 0 ? (
              <button
                type="button"
                onClick={() => setLocalSearch('')}
                aria-label={t.library.search.closeSearch}
                className="absolute right-1.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition hover:bg-elevated hover:text-ink"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  fill="none"
                  className="h-3 w-3"
                >
                  <path
                    d="M4.5 4.5l7 7M11.5 4.5l-7 7"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            ) : null}
          </div>

          <div className="grid min-w-0 grid-cols-[repeat(2,minmax(0,1fr))] gap-2 sm:flex sm:items-center">
            {SECTION_TYPES[section].length > 1 ? (
              <div className="relative min-w-0">
                <select
                  aria-label={t.publicProfile.section.typeAria}
                  value={typeFilter}
                  onChange={(event) =>
                    setTypeFilter(event.target.value as TypeFilter)
                  }
                  className="h-9 w-full min-w-0 appearance-none truncate rounded-xl border border-line-strong bg-surface pl-3 pr-8 text-xs font-medium text-ink shadow-xs transition hover:border-accent-bright/60 focus:border-accent-bright focus:outline-none sm:w-auto dark:bg-canvas"
                >
                  {typeOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <SelectChevron />
              </div>
            ) : null}

            <div className="relative min-w-0">
              <select
                aria-label={t.publicProfile.section.sortAria}
                value={sortOption}
                onChange={(event) =>
                  setSortOption(event.target.value as SortOption)
                }
                className="h-9 w-full min-w-0 appearance-none truncate rounded-xl border border-line-strong bg-surface pl-3 pr-8 text-xs font-medium text-ink shadow-xs transition hover:border-accent-bright/60 focus:border-accent-bright focus:outline-none sm:w-auto dark:bg-canvas"
              >
                {sortOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <SelectChevron />
            </div>
          </div>

          <div
            role="group"
            aria-label={t.common.views.label}
            className="inline-flex h-9 max-w-full shrink-0 items-center self-start rounded-xl border border-line-strong bg-surface p-0.5 text-xs font-semibold shadow-xs sm:self-auto dark:bg-canvas"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'gallery'}
              onClick={() => setViewMode('gallery')}
              className={`relative inline-flex h-full shrink-0 items-center justify-center rounded-[9px] px-2.5 leading-none whitespace-nowrap transition ${
                viewMode === 'gallery'
                  ? 'text-ink'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {viewMode === 'gallery' ? (
                <SlidingTabPill
                  layoutId="public-profile-viewmode-pill"
                  className="absolute inset-0 rounded-[9px] bg-subtle shadow-xs ring-1 ring-line-strong"
                />
              ) : null}
              <span className="relative z-10">{t.common.views.gallery}</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'compact'}
              onClick={() => setViewMode('compact')}
              className={`relative inline-flex h-full shrink-0 items-center justify-center rounded-[9px] px-2.5 leading-none whitespace-nowrap transition ${
                viewMode === 'compact'
                  ? 'text-ink'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {viewMode === 'compact' ? (
                <SlidingTabPill
                  layoutId="public-profile-viewmode-pill"
                  className="absolute inset-0 rounded-[9px] bg-subtle shadow-xs ring-1 ring-line-strong"
                />
              ) : null}
              <span className="relative z-10">{t.common.views.compact}</span>
            </button>
          </div>
        </div>
      </div>

      {fetchError ? (
        <div
          role="alert"
          className="rounded-xl border border-status-dropped/35 bg-status-dropped-soft px-4 py-3 text-xs font-medium text-status-dropped"
        >
          {fetchError}
        </div>
      ) : null}

      {isLoadingFilter || (isLoadingMore && visibleEntries.length === 0) ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div key={idx} className="space-y-2">
              <div className="velvet-shimmer aspect-[2/3] rounded-2xl border border-line" />
              <div className="velvet-shimmer h-3.5 w-4/5 rounded-md" />
              <div className="velvet-shimmer h-3 w-3/5 rounded-md" />
            </div>
          ))}
        </div>
      ) : visibleEntries.length === 0 ? (
        <div className="velvet-surface flex flex-col items-center justify-center rounded-3xl border-dashed border-line-strong px-6 py-16 text-center sm:py-20">
          <EmptyStateArt variant="frame" className="h-24 w-24" />
          <p className="mt-4 font-display text-base font-bold text-ink">
            {stats.totalEntries === 0
              ? t.publicProfile.section.emptyProfileTitle
              : t.publicProfile.section.emptyFilterTitle}
          </p>
          <p className="mt-1.5 max-w-md text-xs text-ink-secondary">
            {stats.totalEntries === 0
              ? t.publicProfile.section.emptyProfileHint
              : t.publicProfile.section.emptyFilterHint}
          </p>
        </div>
      ) : (
        <VirtualizedMediaGrid
          items={visibleEntries}
          getItemKey={(entry) => entry.id}
          viewMode={viewMode}
          hasNextPage={nextCursor !== null}
          isFetchingNextPage={isLoadingMore}
          onLoadMore={handleLoadMore}
          renderItem={(entry) => (
            <EntryCard
              entry={entry}
              variant={viewMode}
              readOnly
              onOpenDetail={setSelectedEntry}
            />
          )}
        />
      )}

      <EntryDetailModal
        entry={selectedEntry}
        readOnly
        onClose={() => setSelectedEntry(null)}
      />
    </section>
  );
}
