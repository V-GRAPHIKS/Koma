'use client';

import { getMediaFormat, isManga } from '@/lib/books/manga';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ADD_BUTTON_COLORS,
  type LibraryChangeHandler,
} from '@/components/home/landing-library-button';
import { LandingMediaDetails } from '@/components/home/landing-media-details';
import {
  MEDIA_TYPE_BADGE_STYLES,
  PLATFORM_BADGE_STYLES,
} from '@/components/library/entry-card';
import {
  RemoveSavedButton,
  type RemoveMediaResult,
} from '@/components/library/remove-saved-button';
import { usePlatformGames } from '@/components/games/use-platform-games';
import { useI18n } from '@/components/providers/preferences-provider';
import { useLocalizedTitles } from '@/components/shared/use-localized-titles';
import { EmptySearchArt } from '@/components/shared/empty-search-art';
import {
  EmptyStateArt,
  SPRING_MODAL,
  SlidingTabPill,
} from '@/components/shared/motion-primitives';
import { useDialogScroll } from '@/components/shared/use-dialog-scroll';
import { useFocusTrap } from '@/components/shared/use-focus-trap';
import {
  UserSearchResults,
  useUserSearch,
} from '@/components/shared/user-search-results';
import { PosterImage } from '@/components/shared/poster-image';
import { toGame, toMediaItem } from '@/lib/games/media-item';
import {
  hasPlatformTag,
  matchesPlatform,
  PLATFORM_FILTERS,
  type PlatformFilter,
} from '@/lib/games/platforms';
import { getRequestError } from '@/lib/i18n/request-error';
import type { Dictionary } from '@/lib/i18n/types';
import type { GameItem } from '@/types/games';
import type { MediaType, SiteSection, UnifiedMediaItem } from '@/types/media';

type SearchFilterType = 'all' | MediaType;
type ShelfFilter = 'all' | 'book' | 'manga';

/** One of the choices under the search box. */
interface FilterPill {
  value: string;
  label: string;
  isActive: boolean;
  onSelect: () => void;
}

interface OpenedDetails {
  item: UnifiedMediaItem;
  keepInRecommendationsBatch: boolean;
}

interface UnifiedSearchPayload {
  query: string;
  items: UnifiedMediaItem[];
  meta: {
    total: number;
    sources: {
      tmdb: 'ok' | 'error' | 'skipped';
      mangaupdates: 'ok' | 'error' | 'skipped';
      openlibrary: 'ok' | 'error' | 'skipped';
    };
  };
}

interface SpotlightSearchTriggerProps {
  section: SiteSection;
  onClick: () => void;
  className?: string;
}

interface MediaSearchBarProps {
  existingMediaKeys: Set<string>;
  addingKeys: Set<string>;
  onAddMedia: (item: UnifiedMediaItem) => Promise<void>;
  onRemoveMedia: (
    item: UnifiedMediaItem,
    isConfirmed: boolean,
  ) => Promise<RemoveMediaResult>;
  /** A title added or removed from its details window. */
  onLibraryChange: LibraryChangeHandler;
  recommendations?: UnifiedMediaItem[];
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
  /** The search only finds titles of this section. */
  section: SiteSection;
  /** Opens the case of a game, instead of its details here. */
  onOpenGame: (game: GameItem) => void;
}

const QUICK_SUGGESTIONS: Record<SiteSection, readonly string[]> = {
  entertainment: ['Dune', 'Severance', 'Frieren'],
  games: ['God of War', 'Elden Ring', 'Hades'],
  books: ['Dune', '1984', 'Sapiens'],
};
const INITIAL_TYPES: Record<SiteSection, SearchFilterType> = {
  entertainment: 'all',
  games: 'game',
  books: 'book',
};
const RECOMMENDATIONS_BATCH_SIZE = 6;
const NO_ITEMS: UnifiedMediaItem[] = [];

function getSearchCopy(t: Dictionary, section: SiteSection) {
  if (section === 'entertainment') {
    const { search } = t.library;
    return {
      trigger: search.triggerPlaceholder,
      placeholder: search.placeholder,
      aria: search.inputAria,
      emptyTitle: search.emptyTitle,
      emptyHint: search.emptyHint,
    };
  }
  const { searchPlaceholder, searchAria, searchHint } = t[section];
  return {
    trigger: searchPlaceholder,
    placeholder: searchPlaceholder,
    aria: searchAria,
    emptyTitle: searchAria,
    emptyHint: searchHint,
  };
}

function matchesGamePlatform(
  { gamePlatform, gamePlatforms }: UnifiedMediaItem,
  filter: PlatformFilter,
): boolean {
  return matchesPlatform(
    { platform: gamePlatform, platforms: gamePlatforms },
    filter,
  );
}

export function buildMediaKey(
  source: string,
  externalId: string,
  type: string,
): string {
  return `${source}:${externalId}:${type}`;
}

export function SpotlightSearchTrigger({
  section,
  onClick,
  className = '',
}: SpotlightSearchTriggerProps) {
  const { t } = useI18n();
  const copy = getSearchCopy(t, section);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={copy.aria}
      className={`group flex h-11 w-full min-w-0 items-center justify-between gap-2.5 rounded-full border border-line-strong bg-surface pl-4 pr-2 text-left text-sm text-ink-secondary shadow-xs transition hover:border-accent-bright/70 hover:bg-elevated/60 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${className}`}
    >
      <span className="flex min-w-0 flex-1 items-center gap-2.5">
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className="h-4 w-4 shrink-0 text-ink-secondary transition group-hover:text-accent-bright"
        >
          <circle
            cx="9"
            cy="9"
            r="5.8"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path
            d="M13.5 13.5L17 17"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
        <span className="min-w-0 truncate text-xs sm:text-sm">
          {copy.trigger}
        </span>
      </span>

      <span className="flex shrink-0 items-center gap-1.5">
        <span className="inline-flex h-7 shrink-0 items-center justify-center rounded-full bg-accent px-3 text-xs font-semibold leading-none whitespace-nowrap text-accent-ink shadow-xs transition group-hover:bg-accent-hover">
          {t.library.search.addActionShort}
        </span>
        <kbd
          title={t.library.search.shortcutHint}
          aria-hidden="true"
          className="hidden h-7 shrink-0 items-center gap-1 rounded-full border border-line-strong bg-elevated px-2.5 text-xs font-semibold text-ink-secondary transition group-hover:border-accent-bright/60 group-hover:text-ink sm:inline-flex"
        >
          Ctrl K
        </kbd>
      </span>
    </button>
  );
}

export function MediaSearchBar({
  existingMediaKeys,
  addingKeys,
  onAddMedia,
  onRemoveMedia,
  onLibraryChange,
  recommendations: savedRecommendations = NO_ITEMS,
  isOpen,
  onOpenChange,
  hideTrigger = false,
  section,
  onOpenGame,
}: MediaSearchBarProps) {
  const { t } = useI18n();
  const copy = getSearchCopy(t, section);
  const initialType = INITIAL_TYPES[section];
  const [internalOpen, setInternalOpen] = useState(false);
  const open = isOpen !== undefined ? isOpen : internalOpen;

  const setOpen = (nextOpen: boolean) => {
    if (onOpenChange) {
      onOpenChange(nextOpen);
    } else {
      setInternalOpen(nextOpen);
    }
  };

  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const openedPosterRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);
  const hasOpenedOnceRef = useRef(false);
  const pendingCycleAdvanceRef = useRef(false);
  const queryRef = useRef('');

  const [query, setQuery] = useState('');
  const [searchType, setSearchType] = useState<SearchFilterType>(initialType);
  const [shelf, setShelf] = useState<ShelfFilter>('all');
  const [platform, setPlatform] = useState<PlatformFilter>('all');
  const [foundItems, setResults] = useState<UnifiedMediaItem[]>([]);
  const results = useLocalizedTitles(foundItems);
  const { games: platformGames, isLoading: isLoadingPlatform } =
    usePlatformGames(platform);
  const suggestions = useMemo(
    () =>
      platformGames.length > 0
        ? platformGames.map(toMediaItem)
        : savedRecommendations,
    [platformGames, savedRecommendations],
  );
  const recommendations = useLocalizedTitles(suggestions);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [openCycle, setOpenCycle] = useState(0);
  // Whether each title changed here was saved before, which decides its place.
  const [initialSavedByKey, setInitialSavedByKey] = useState<
    Map<string, boolean>
  >(() => new Map());

  const [openedDetails, setOpenedDetails] = useState<OpenedDetails | null>(
    null,
  );

  // A filter means looking for a title, not for a person.
  const isUnfiltered =
    section === 'games'
      ? platform === 'all'
      : section === 'books'
        ? shelf === 'all'
        : searchType === 'all';
  const foundUsers = useUserSearch(query, open && isUnfiltered);

  // Every opening starts from an empty box. Done on the `open` change itself,
  // because the parent can close the dialog without going through `setOpen`.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setSearchType(initialType);
      setShelf('all');
      setPlatform('all');
    } else {
      setQuery('');
      setResults([]);
      setSearchError(null);
      setIsSearching(false);
      setHasSearched(false);
      setOpenedDetails(null);
    }
  }

  const searchTypeOptions: { value: SearchFilterType; label: string }[] = [
    { value: 'all', label: t.common.formats.allShort },
    { value: 'movie', label: t.common.formats.movies },
    { value: 'tv', label: t.common.formats.tvPlural },
    { value: 'anime', label: t.common.formats.animePlural },
  ];

  const shelfOptions: { value: ShelfFilter; label: string }[] = [
    { value: 'all', label: t.common.formats.allShort },
    { value: 'book', label: t.common.formats.books },
    { value: 'manga', label: t.common.formats.mangaPlural },
  ];
  // Each section has the filter that makes sense for it.
  const filterPills: FilterPill[] =
    section === 'games'
      ? PLATFORM_FILTERS.map((value) => ({
          value,
          label:
            value === 'all'
              ? t.common.formats.allShort
              : t.games.platforms[value],
          isActive: platform === value,
          onSelect: () => setPlatform(value),
        }))
      : section === 'books'
        ? shelfOptions.map(({ value, label }) => ({
            value,
            label,
            isActive: shelf === value,
            onSelect: () => setShelf(value),
          }))
        : searchTypeOptions.map(({ value, label }) => ({
            value,
            label,
            isActive: searchType === value,
            onSelect: () => setSearchType(value),
          }));
  // The catalogue finds games by name only: the platform filters what it found.
  const visibleResults = results.filter(
    (item) => item.type !== 'game' || matchesGamePlatform(item, platform),
  );

  const typeLabels: Record<MediaType, string> = {
    movie: t.common.formats.movie,
    tv: t.common.formats.tv,
    anime: t.common.formats.anime,
    book: t.common.formats.book,
    game: t.common.formats.game,
  };

  function handleQueryChange(nextValue: string) {
    queryRef.current = nextValue;
    setQuery(nextValue);
    if (nextValue.trim().length < 2) {
      setResults([]);
      setSearchError(null);
      setIsSearching(false);
      setHasSearched(false);
    }
  }

  function handleRefreshRecommendations() {
    setOpenCycle((prev) => prev + 1);
    setInitialSavedByKey(new Map());
  }

  /** Saving or removing a recommendation must not reorder the list. */
  function keepRecommendationInPlace(mediaKey: string) {
    const wasSaved = existingMediaKeys.has(mediaKey);
    setInitialSavedByKey((prev) =>
      prev.has(mediaKey) ? prev : new Map(prev).set(mediaKey, wasSaved),
    );
  }

  function handleAddFromCard(
    item: UnifiedMediaItem,
    mediaKey: string,
    keepInRecommendationsBatch: boolean,
  ) {
    if (keepInRecommendationsBatch) {
      keepRecommendationInPlace(mediaKey);
    }
    void onAddMedia(item);
  }

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      pendingCycleAdvanceRef.current = false;
      queryRef.current = '';
      return;
    }

    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      if (!hasOpenedOnceRef.current) {
        hasOpenedOnceRef.current = true;
      } else if (queryRef.current.trim().length < 2) {
        pendingCycleAdvanceRef.current = true;
      }
    }

    if (!pendingCycleAdvanceRef.current) {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      if (!pendingCycleAdvanceRef.current) {
        return;
      }
      pendingCycleAdvanceRef.current = false;
      setOpenCycle((prev) => prev + 1);
      setInitialSavedByKey(new Map());
    });

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [open]);

  const { visibleRecommendations, canRefreshRecommendations } = useMemo(() => {
    const filtered = recommendations.filter(
      (item) =>
        (searchType === 'all' || item.type === searchType) &&
        (shelf === 'all' || getMediaFormat(item) === shelf) &&
        (platform === 'all' ||
          hasPlatformTag(
            { platform: item.gamePlatform, console: item.gameConsole },
            platform,
          )),
    );

    if (filtered.length === 0) {
      return {
        visibleRecommendations: [] as UnifiedMediaItem[],
        canRefreshRecommendations: false,
      };
    }

    const unsaved: UnifiedMediaItem[] = [];
    const saved: UnifiedMediaItem[] = [];

    for (const item of filtered) {
      const key = buildMediaKey(item.source, item.externalId, item.type);
      if (initialSavedByKey.get(key) ?? existingMediaKeys.has(key)) {
        saved.push(item);
      } else {
        unsaved.push(item);
      }
    }

    const prioritized = [...unsaved, ...saved];
    const batchCount = Math.min(RECOMMENDATIONS_BATCH_SIZE, prioritized.length);
    const startIndex =
      (openCycle * RECOMMENDATIONS_BATCH_SIZE) % prioritized.length;

    const batch: UnifiedMediaItem[] = [];
    const seen = new Set<string>();

    for (
      let offset = 0;
      offset < prioritized.length && batch.length < batchCount;
      offset += 1
    ) {
      const candidate = prioritized[(startIndex + offset) % prioritized.length];
      const key = buildMediaKey(
        candidate.source,
        candidate.externalId,
        candidate.type,
      );
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      batch.push(candidate);
    }

    return {
      visibleRecommendations: batch,
      canRefreshRecommendations:
        prioritized.length > RECOMMENDATIONS_BATCH_SIZE,
    };
  }, [
    existingMediaKeys,
    initialSavedByKey,
    openCycle,
    platform,
    recommendations,
    searchType,
    shelf,
  ]);

  function renderAddAction(
    item: UnifiedMediaItem,
    keepInRecommendationsBatch: boolean,
  ) {
    const mediaKey = buildMediaKey(item.source, item.externalId, item.type);
    const isAdding = addingKeys.has(mediaKey);

    if (existingMediaKeys.has(mediaKey)) {
      return (
        <RemoveSavedButton
          title={item.title}
          onRemove={(isConfirmed) => {
            if (keepInRecommendationsBatch) {
              keepRecommendationInPlace(mediaKey);
            }
            return onRemoveMedia(item, isConfirmed);
          }}
        />
      );
    }

    return (
      <motion.button
        type="button"
        whileTap={{ scale: 0.95 }}
        disabled={isAdding}
        onClick={() =>
          handleAddFromCard(item, mediaKey, keepInRecommendationsBatch)
        }
        className={`inline-flex h-9 shrink-0 items-center justify-center rounded-xl px-2.5 text-xs font-semibold leading-none whitespace-nowrap shadow-xs transition disabled:cursor-not-allowed disabled:opacity-60 sm:px-3 ${ADD_BUTTON_COLORS}`}
      >
        {isAdding ? t.library.search.saving : t.library.search.add}
      </motion.button>
    );
  }

  function renderMediaResultCard(
    item: UnifiedMediaItem,
    keepInRecommendationsBatch = false,
  ) {
    const mediaKey = buildMediaKey(item.source, item.externalId, item.type);

    return (
      <div
        key={mediaKey}
        className="flex min-w-0 max-w-full items-center gap-2.5 overflow-hidden rounded-2xl border border-line bg-canvas/85 p-2.5 transition hover:border-line-strong sm:gap-3"
      >
        <button
          type="button"
          onClick={(event) => {
            const game = item.type === 'game' ? toGame(item) : null;
            if (game) {
              setOpen(false);
              onOpenGame(game);
              return;
            }
            openedPosterRef.current = event.currentTarget;
            setOpenedDetails({ item, keepInRecommendationsBatch });
          }}
          aria-label={`${t.library.card.openDetailsAriaPrefix} ${item.title}`}
          title={`${t.library.card.openDetailsAriaPrefix} ${item.title}`}
          className="group relative aspect-[2/3] w-11 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-line bg-elevated transition hover:border-accent-bright/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
        >
          <PosterImage
            src={item.posterUrl}
            alt=""
            fill
            sizes="44px"
            className="object-cover transition duration-300 group-hover:scale-105"
            seed={item.externalId}
          />
        </button>

        <div className="min-w-0 flex-1 space-y-1 overflow-hidden">
          <p
            title={item.title}
            className="line-clamp-2 break-words font-display text-xs font-bold leading-snug text-ink sm:text-sm"
          >
            {item.title}
          </p>
          <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-ink-secondary">
            <span
              className={`inline-flex h-5 shrink-0 items-center rounded border px-1.5 text-xs font-semibold leading-none whitespace-nowrap ${
                item.gamePlatform
                  ? PLATFORM_BADGE_STYLES[item.gamePlatform]
                  : MEDIA_TYPE_BADGE_STYLES[getMediaFormat(item)]
              }`}
            >
              {item.gamePlatform
                ? t.games.platforms[item.gamePlatform]
                : isManga(item)
                  ? t.common.formats.manga
                  : typeLabels[item.type]}
            </span>
            {item.releaseYear ? (
              <span className="shrink-0 text-xs tabular-nums">
                {item.releaseYear}
              </span>
            ) : null}
            {item.type !== 'movie' &&
            item.totalEpisodes !== null &&
            item.totalEpisodes > 0 ? (
              <span className="shrink-0 text-xs tabular-nums text-ink-muted">
                · {item.totalEpisodes}{' '}
                {isManga(item)
                  ? t.books.chaptersShort
                  : item.type === 'book'
                  ? t.books.pagesShort
                  : t.library.search.episodesShort}
              </span>
            ) : null}
          </div>
        </div>

        <div className="shrink-0">
          {renderAddAction(item, keepInRecommendationsBatch)}
        </div>
      </div>
    );
  }

  useDialogScroll(open);
  useFocusTrap(open, panelRef);

  useEffect(() => {
    if (!open) {
      return;
    }

    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 40);

    return () => clearTimeout(focusTimer);
  }, [open]);

  const isShowingDetails = openedDetails !== null;

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (isShowingDetails) {
          setOpenedDetails(null);
        } else {
          setOpen(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isShowingDetails, open]);

  // Back in the list, focus returns to the cover that opened the details.
  useEffect(() => {
    if (open && !isShowingDetails) {
      openedPosterRef.current?.focus();
    }
    if (!open) {
      openedPosterRef.current = null;
    }
  }, [isShowingDetails, open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const trimmed = query.trim();

    if (trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);

      try {
        const params = new URLSearchParams(
          section === 'games'
            ? { q: trimmed }
            : { q: trimmed, type: searchType, limit: '12' },
        );
        if (shelf !== 'all') {
          params.set('shelf', shelf);
        }
        const endpoint =
          section === 'games' ? '/api/games/search' : '/api/search';

        const response = await fetch(`${endpoint}?${params.toString()}`, {
          method: 'GET',
          signal: controller.signal,
        });

        if (!response.ok) {
          setSearchError(
            getRequestError(response.status, t.library.search.searchFailed, t),
          );
          setResults([]);
          setHasSearched(true);
          return;
        }

        if (section === 'games') {
          const data = (await response.json()) as { items: GameItem[] };
          setResults(data.items.map(toMediaItem));
        } else {
          const data = (await response.json()) as UnifiedSearchPayload;
          setResults(data.items);
        }
        setHasSearched(true);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setSearchError(t.library.search.networkError);
        setResults([]);
        setHasSearched(true);
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [open, query, searchType, section, shelf, t]);

  return (
    <>
      {!hideTrigger ? (
        <SpotlightSearchTrigger
          section={section}
          onClick={() => setOpen(true)}
        />
      ) : null}

      <AnimatePresence>
        {open ? (
          <motion.div
            key="spotlight-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={t.library.search.spotlightTitle}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setOpen(false);
              }
            }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-md sm:items-start sm:px-4 sm:pt-[8vh] dark:bg-black/75"
          >
            <motion.div
              key="spotlight-panel"
              ref={panelRef}
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.98 }}
              transition={SPRING_MODAL}
              className={`velvet-surface flex h-[92dvh] w-full min-w-0 flex-col overflow-hidden rounded-t-3xl border-line-strong text-ink shadow-2xl sm:max-h-[82vh] sm:rounded-3xl ${
                openedDetails ? 'max-w-4xl sm:h-[82vh]' : 'max-w-3xl sm:h-auto'
              }`}
            >
              {openedDetails ? (
                <LandingMediaDetails
                  item={openedDetails.item}
                  onBack={() => setOpenedDetails(null)}
                  onClose={() => setOpen(false)}
                  onLibraryChange={(change, entry) => {
                    if (openedDetails.keepInRecommendationsBatch) {
                      const { source, externalId, type } = openedDetails.item;
                      keepRecommendationInPlace(
                        buildMediaKey(source, externalId, type),
                      );
                    }
                    onLibraryChange(change, entry);
                  }}
                />
              ) : null}

              {/* Kept mounted so results and scroll survive "back". */}
              <div
                className={
                  openedDetails ? 'hidden' : 'flex min-h-0 flex-1 flex-col'
                }
              >
                {/* Spotlight Search Input Header */}
                <div className="min-w-0 border-b border-line bg-elevated/45 px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="relative min-w-0 flex-1">
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 20 20"
                        fill="none"
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-accent-bright"
                      >
                        <circle
                          cx="9"
                          cy="9"
                          r="5.8"
                          stroke="currentColor"
                          strokeWidth="1.8"
                        />
                        <path
                          d="M13.5 13.5L17 17"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </svg>

                      <input
                        ref={inputRef}
                        type="text"
                        inputMode="search"
                        enterKeyHint="search"
                        value={query}
                        onChange={(event) =>
                          handleQueryChange(event.target.value)
                        }
                        placeholder={copy.placeholder}
                        aria-label={copy.aria}
                        className="h-12 w-full min-w-0 rounded-2xl border border-line-strong bg-surface pl-10 pr-10 text-sm font-medium text-ink shadow-xs placeholder:text-ink-muted transition focus:border-accent-bright focus:outline-none sm:text-base dark:bg-canvas"
                      />

                      {query.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            handleQueryChange('');
                            inputRef.current?.focus();
                          }}
                          aria-label={t.library.search.closeSearch}
                          className="absolute right-2.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted transition hover:bg-elevated hover:text-ink"
                        >
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 16 16"
                            fill="none"
                            className="h-3.5 w-3.5"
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

                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label={t.library.search.closeSearch}
                      className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-line-strong bg-surface text-xs font-semibold text-ink shadow-xs transition hover:border-accent-bright/70 hover:bg-elevated"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 16 16"
                        fill="none"
                        className="h-4 w-4"
                      >
                        <path
                          d="M4 4l8 8M12 4l-8 8"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  </div>

                  {/* Format Pills with SlidingTabPill */}
                  <div className="mt-3 flex min-w-0 items-center justify-between gap-2">
                    <div
                      role="group"
                      aria-label={
                        section === 'games'
                          ? t.games.platformFilterAria
                          : t.library.search.typeGroupAria
                      }
                      className="no-scrollbar flex h-9 w-full min-w-0 max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-line bg-canvas p-1 sm:w-auto"
                    >
                      {filterPills.map(({ value, label, isActive, onSelect }) => {
                        return (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={isActive}
                            onClick={onSelect}
                            className={`relative inline-flex h-full flex-1 shrink-0 items-center justify-center rounded-lg px-3 text-xs font-semibold leading-none whitespace-nowrap transition sm:flex-none ${
                              isActive
                                ? 'text-accent-ink'
                                : 'text-ink-secondary hover:text-ink'
                            }`}
                          >
                            {/* Not while hidden: it would slide in on return. */}
                            {isActive && !isShowingDetails ? (
                              <SlidingTabPill
                                layoutId="spotlight-format-pill"
                                className="absolute inset-0 rounded-lg bg-accent shadow-xs"
                              />
                            ) : null}
                            <span className="relative z-10">
                              {label}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {isSearching ? (
                      <span className="hidden shrink-0 items-center gap-1.5 text-xs font-medium text-ink-secondary sm:inline-flex">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent-bright" />
                        {t.library.search.searching}
                      </span>
                    ) : visibleResults.length > 0 ? (
                      <span className="hidden shrink-0 text-xs font-medium tabular-nums text-ink-muted sm:inline">
                        {t.library.search.unifiedResultsLabel} (
                        {visibleResults.length})
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Scrollable Results & States */}
                <div
                  data-dialog-scroll
                  className="min-w-0 flex-1 overflow-y-auto p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-5"
                >
                  <UserSearchResults
                    users={foundUsers}
                    onNavigate={() => setOpen(false)}
                  />
                  {searchError ? (
                    <div
                      role="alert"
                      className="rounded-2xl border border-status-dropped/35 bg-status-dropped-soft px-4 py-3 text-xs font-medium text-status-dropped"
                    >
                      {searchError}
                    </div>
                  ) : isSearching || (!hasSearched && isLoadingPlatform) ? (
                    <div className="grid min-w-0 w-full grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
                      {Array.from({ length: 6 }).map((_, index) => (
                        <div
                          key={index}
                          className="flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-canvas/70 p-2.5"
                        >
                          <div className="velvet-shimmer aspect-[2/3] w-11 shrink-0 rounded-lg" />
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="velvet-shimmer h-3.5 w-3/4 rounded-md" />
                            <div className="velvet-shimmer h-3 w-1/2 rounded-md" />
                          </div>
                          <div className="velvet-shimmer h-8 w-20 shrink-0 rounded-lg" />
                        </div>
                      ))}
                    </div>
                  ) : visibleResults.length > 0 ? (
                    <div className="grid min-w-0 w-full grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
                      {visibleResults.map((item) =>
                        renderMediaResultCard(item, false),
                      )}
                    </div>
                  ) : hasSearched &&
                    foundUsers.length > 0 ? null : hasSearched ? (
                    <div className="flex flex-col items-center justify-center py-10 text-center">
                      <EmptySearchArt section={section} />
                      <p className="mt-3 max-w-md break-words text-base leading-relaxed font-medium text-ink-secondary sm:text-lg">
                        {t.library.search.noResultsPrefix} &ldquo;{query.trim()}
                        &rdquo;
                        {t.library.search.noResultsSuffix}
                      </p>
                    </div>
                  ) : visibleRecommendations.length > 0 ? (
                    <div className="min-w-0">
                      <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
                        <h3 className="truncate font-display text-sm font-bold text-ink">
                          {t.library.search.recommendationsTitle}
                        </h3>

                        {canRefreshRecommendations ? (
                          <button
                            type="button"
                            onClick={handleRefreshRecommendations}
                            aria-label={
                              t.library.search.recommendationsRefreshAria
                            }
                            title={t.library.search.recommendationsRefreshAria}
                            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-line-strong bg-surface px-2.5 text-xs font-semibold leading-none whitespace-nowrap text-ink shadow-xs transition hover:border-accent-bright/70 hover:bg-elevated active:scale-95"
                          >
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 20 20"
                              fill="none"
                              className="h-3.5 w-3.5 shrink-0"
                            >
                              <path
                                d="M15.75 10a5.75 5.75 0 1 1-1.39-3.75M15.75 4.25v2.5h-2.5"
                                stroke="currentColor"
                                strokeWidth="1.75"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                            <span>
                              {t.library.search.recommendationsRefresh}
                            </span>
                          </button>
                        ) : null}
                      </div>

                      <div className="grid min-w-0 w-full grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
                        {visibleRecommendations.map((item) =>
                          renderMediaResultCard(item, true),
                        )}
                      </div>

                      <p className="mt-4 border-t border-line pt-3 text-center text-sm leading-relaxed text-ink-muted">
                        {t.library.search.recommendationsSearchHint}
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-8 text-center sm:py-10">
                      <EmptyStateArt variant="frame" className="h-20 w-20" />
                      <h3 className="mt-3 font-display text-base font-bold text-ink">
                        {copy.emptyTitle}
                      </h3>
                      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-secondary">
                        {copy.emptyHint}
                      </p>

                      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                        <span className="text-xs font-semibold text-ink-muted">
                          {t.library.search.quickTipsLabel}:
                        </span>
                        {QUICK_SUGGESTIONS[section].map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => {
                              handleQueryChange(suggestion);
                              inputRef.current?.focus();
                            }}
                            className="inline-flex h-7 items-center rounded-full border border-line-strong bg-surface px-3 text-xs font-medium text-ink shadow-xs transition hover:border-accent-bright/60 hover:bg-elevated dark:bg-elevated dark:hover:bg-surface"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
