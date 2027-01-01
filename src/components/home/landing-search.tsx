'use client';

import { getMediaFormat } from '@/lib/books/manga';
import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LandingMediaDetails } from '@/components/home/landing-media-details';
import { useDialogKeyboard } from '@/components/home/use-dialog-keyboard';
import { useReloadRotation } from '@/components/home/use-reload-rotation';
import {
  MEDIA_TYPE_BADGE_STYLES,
  PLATFORM_BADGE_STYLES,
} from '@/components/library/entry-card';
import { useI18n } from '@/components/providers/preferences-provider';
import { EmptySearchArt } from '@/components/shared/empty-search-art';
import {
  EmptyStateArt,
  SPRING_MODAL,
} from '@/components/shared/motion-primitives';
import { PosterImage } from '@/components/shared/poster-image';
import { useLocalizedTitles } from '@/components/shared/use-localized-titles';
import {
  UserSearchResults,
  useUserSearch,
} from '@/components/shared/user-search-results';
import { usePlatformGames } from '@/components/games/use-platform-games';
import { GAME_GENRES } from '@/lib/games/genres';
import {
  hasPlatformTag,
  matchesPlatform,
  PLATFORM_FILTERS,
  type PlatformFilter,
} from '@/lib/games/platforms';
import { getTitleKey } from '@/lib/media/titles';
import type { GameGenre, GameItem } from '@/types/games';
import type { MediaType, UnifiedMediaItem } from '@/types/media';

type SearchFilter = 'all' | MediaType;
type ShelfFilter = 'all' | 'book' | 'manga';
type SearchItem = UnifiedMediaItem | GameItem;

/** Each tab of the site only searches what belongs to it. */
type LandingSearchProps = { className?: string } & (
  | {
      section?: 'entertainment' | 'books';
      recommendations?: UnifiedMediaItem[];
      onOpenGame?: never;
    }
  | {
      section: 'games';
      recommendations?: GameItem[];
      onOpenGame: (game: GameItem) => void;
    }
);

interface SearchOutcome {
  /** `filter:shelf:query` that produced this outcome. */
  key: string;
  items: SearchItem[];
  failed: boolean;
}

const NO_ITEMS: never[] = [];
const SEARCH_DEBOUNCE_MS = 300;
const RECOMMENDATION_SET_SIZE = 6;

function isGame(item: SearchItem): item is GameItem {
  return 'coverUrl' in item;
}

function SearchIcon({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className={className}
    >
      <circle cx="9" cy="9" r="5.8" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M13.5 13.5L17 17"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** A row of choices under the search box. What does not fit scrolls, or wraps on a computer. */
function FilterPills<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="no-scrollbar mt-3 flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-line bg-canvas p-1 sm:w-fit sm:flex-wrap"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={(event) => {
            onChange(option.value);
            event.currentTarget.scrollIntoView({
              block: 'nearest',
              inline: 'center',
              behavior: 'smooth',
            });
          }}
          className={`inline-flex h-7 flex-1 shrink-0 items-center justify-center rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition sm:flex-none ${
            value === option.value
              ? 'bg-accent text-accent-ink'
              : 'text-ink-secondary hover:text-ink'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Catalog search in the header. Movies, series, anime and books show their
 * information, with a shortcut to save them; a game opens its case.
 */
export function LandingSearch({
  section = 'entertainment',
  recommendations = NO_ITEMS,
  onOpenGame,
  className = '',
}: LandingSearchProps) {
  const { t } = useI18n();
  const copy =
    section === 'entertainment'
      ? {
          placeholder: t.landing.search.triggerPlaceholder,
          aria: t.landing.search.dialogAria,
          hint: t.landing.search.hint,
        }
      : {
          placeholder: t[section].searchPlaceholder,
          aria: t[section].searchAria,
          hint: t[section].searchHint,
        };
  const setIndex = useReloadRotation(
    'koma:landing-search-set',
    Math.ceil(recommendations.length / RECOMMENDATION_SET_SIZE),
  );
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchFilter>(
    section === 'books' ? 'book' : 'all',
  );
  const [shelf, setShelf] = useState<ShelfFilter>('all');
  const [platform, setPlatform] = useState<PlatformFilter>('all');
  const [genre, setGenre] = useState<'all' | GameGenre>('all');
  const platformGames = usePlatformGames(platform);
  const [outcome, setOutcome] = useState<SearchOutcome | null>(null);
  const [selected, setSelected] = useState<UnifiedMediaItem | null>(null);

  // Asked for only once the search is open.
  const shownMedia = useMemo(
    () =>
      isOpen
        ? [
            ...(outcome?.items ?? []),
            ...(recommendations as SearchItem[]),
          ].filter((item): item is UnifiedMediaItem => !isGame(item))
        : NO_ITEMS,
    [isOpen, outcome, recommendations],
  );
  const localizedMedia = useLocalizedTitles(shownMedia);
  const titles = useMemo(
    () =>
      new Map(localizedMedia.map((item) => [getTitleKey(item), item.title])),
    [localizedMedia],
  );
  const localize = <T extends SearchItem>(item: T): T =>
    isGame(item)
      ? item
      : { ...item, title: titles.get(getTitleKey(item)) ?? item.title };

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const trimmed = query.trim();
  const requestKey = trimmed.length >= 2 ? `${filter}:${shelf}:${trimmed}` : null;
  const current = outcome && outcome.key === requestKey ? outcome : null;
  const isSearching = requestKey !== null && current === null;

  // A filter means looking for a title, not for a person.
  const isUnfiltered =
    section === 'games'
      ? platform === 'all' && genre === 'all'
      : section === 'books'
        ? shelf === 'all'
        : filter === 'all';
  const foundUsers = useUserSearch(query, isOpen && isUnfiltered);

  // The catalogue finds games by name only: these two filter what it found.
  const matchesGameFilters = (game: GameItem) =>
    matchesPlatform(game, platform) &&
    (genre === 'all' || Boolean(game.genres?.includes(genre)));
  const foundItems = (current?.items ?? []).filter(
    (item) => !isGame(item) || matchesGameFilters(item),
  );

  // A new set of six on each page load, following the active format filter.
  // A platform suggests the games with its tag, not all that can be played on it.
  const suggestions: SearchItem[] =
    platformGames.games.length > 0 ? platformGames.games : recommendations;
  const candidates = suggestions.filter((item) =>
    isGame(item)
      ? (platform === 'all' || hasPlatformTag(item, platform)) &&
        (genre === 'all' || Boolean(item.genres?.includes(genre)))
      : (filter === 'all' || item.type === filter) &&
        (shelf === 'all' || shelf === getMediaFormat(item)),
  );
  const recommended = Array.from(
    { length: Math.min(RECOMMENDATION_SET_SIZE, candidates.length) },
    (_, offset) =>
      candidates[
        (setIndex * RECOMMENDATION_SET_SIZE + offset) % candidates.length
      ],
  );

  const formatOptions: { value: SearchFilter; label: string }[] = [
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
  const platformOptions = PLATFORM_FILTERS.map((value) => ({
    value,
    label:
      value === 'all' ? t.common.formats.allShort : t.games.platforms[value],
  }));
  const genreOptions: { value: 'all' | GameGenre; label: string }[] = [
    { value: 'all', label: t.games.allGenres },
    ...GAME_GENRES.map((value) => ({ value, label: t.games.genres[value] })),
  ];

  const close = useCallback(() => {
    setIsOpen(false);
    setSelected(null);
    // The next search starts from an empty box.
    setQuery('');
    setOutcome(null);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsOpen(true);
      }
    };

    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    if (!isOpen || selected) {
      return;
    }

    const focusTimer = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(focusTimer);
  }, [isOpen, selected]);

  const handleEscape = useCallback(() => {
    if (selected) {
      setSelected(null);
    } else {
      close();
    }
  }, [close, selected]);
  useDialogKeyboard(isOpen, panelRef, handleEscape);

  useEffect(() => {
    if (!isOpen || requestKey === null || outcome?.key === requestKey) {
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      try {
        const params = new URLSearchParams(
          section === 'games'
            ? { q: trimmed }
            : { q: trimmed, type: filter, limit: '18' },
        );
        if (shelf !== 'all') {
          params.set('shelf', shelf);
        }
        const endpoint =
          section === 'games' ? '/api/games/search' : '/api/search';
        const response = await fetch(`${endpoint}?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Search failed with HTTP ${response.status}.`);
        }

        const data = (await response.json()) as { items: SearchItem[] };
        setOutcome({ key: requestKey, items: data.items, failed: false });
      } catch {
        if (!controller.signal.aborted) {
          setOutcome({ key: requestKey, items: [], failed: true });
        }
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [filter, isOpen, outcome?.key, requestKey, section, shelf, trimmed]);

  const choose = (item: SearchItem) => {
    if (isGame(item)) {
      close();
      onOpenGame?.(item);
    } else {
      setSelected(item);
    }
  };

  const getBadge = (item: SearchItem) => {
    if (!isGame(item)) {
      return {
        label: t.common.formats[getMediaFormat(item)],
        style: MEDIA_TYPE_BADGE_STYLES[getMediaFormat(item)],
      };
    }
    return item.platform
      ? {
          label: t.games.platforms[item.platform],
          style: PLATFORM_BADGE_STYLES[item.platform],
        }
      : null;
  };

  // `fill` is the 3x2 recommendations layout: from `sm` up the posters stretch
  // to use the whole height of the dialog.
  const renderGrid = (items: SearchItem[], fill = false) => (
    <ul
      className={`grid grid-cols-3 gap-3 ${
        fill
          ? 'sm:flex-1 sm:grid-rows-[repeat(2,minmax(14rem,1fr))]'
          : 'sm:grid-cols-4'
      }`}
    >
      {items.map(localize).map((item) => {
        const badge = getBadge(item);
        return (
          <li
            key={
              isGame(item)
                ? item.id
                : `${item.source}:${item.type}:${item.externalId}`
            }
            className={fill ? 'min-w-0 sm:min-h-0' : 'min-w-0'}
          >
            <button
              type="button"
              onClick={() => choose(item)}
              className={`group flex w-full min-w-0 flex-col gap-1.5 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright ${fill ? 'sm:h-full' : ''}`}
            >
              <span
                className={`relative block aspect-[2/3] w-full overflow-hidden rounded-xl border border-line bg-elevated transition group-hover:border-accent-bright/70 ${fill ? 'sm:aspect-auto sm:min-h-0 sm:flex-1' : ''}`}
              >
                <PosterImage
                  src={isGame(item) ? item.coverUrl : item.posterUrl}
                  alt=""
                  fill
                  sizes={
                    fill
                      ? '(min-width: 640px) 260px, 30vw'
                      : '(min-width: 640px) 160px, 30vw'
                  }
                  className="object-cover transition duration-300 group-hover:scale-105"
                  seed={isGame(item) ? item.id : item.externalId}
                />
              </span>
              <span
                className={`line-clamp-2 break-words text-xs font-semibold leading-snug text-ink ${fill ? 'sm:line-clamp-1' : ''}`}
              >
                {item.title}
              </span>
              <span className="flex flex-wrap items-center gap-1.5">
                {badge ? (
                  <span
                    className={`inline-flex h-4 items-center rounded border px-1 text-xs font-semibold ${badge.style}`}
                  >
                    {badge.label}
                  </span>
                ) : null}
                {item.releaseYear ? (
                  <span className="text-xs tabular-nums text-ink-muted">
                    {item.releaseYear}
                  </span>
                ) : null}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <div className={className}>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setIsOpen(true)}
          aria-haspopup="dialog"
          className="group flex h-10 w-full min-w-0 items-center gap-2.5 rounded-full border border-line-strong bg-surface px-3.5 text-left text-xs text-ink-secondary shadow-xs transition hover:border-accent-bright/70 hover:bg-elevated/60 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:text-sm"
        >
          <SearchIcon className="h-4 w-4 shrink-0 transition group-hover:text-accent-bright" />
          <span className="min-w-0 flex-1 truncate">{copy.placeholder}</span>
          <kbd
            aria-hidden="true"
            className="hidden h-6 shrink-0 items-center rounded-full border border-line-strong bg-elevated px-2 text-xs font-semibold lg:inline-flex"
          >
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Portalled: the header's backdrop filter would trap a fixed overlay. */}
      {typeof document !== 'undefined'
        ? createPortal(
            <AnimatePresence>
              {isOpen ? (
                <motion.div
                  key="landing-search"
                  data-accent={section}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  onMouseDown={(event) => {
                    if (event.target === event.currentTarget) {
                      close();
                    }
                  }}
                  className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-md sm:items-center sm:p-4"
                >
                  <motion.div
                    ref={panelRef}
                    role="dialog"
                    aria-modal="true"
                    aria-label={copy.aria}
                    initial={{ opacity: 0, y: 20, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 14, scale: 0.98 }}
                    transition={SPRING_MODAL}
                    // Narrower while searching, so 3x2 posters keep their shape.
                    className={`velvet-surface flex h-[92dvh] w-full min-w-0 max-w-4xl flex-col overflow-hidden rounded-t-3xl border-line-strong text-ink shadow-2xl sm:h-[calc(100dvh-3rem)] sm:rounded-3xl ${
                      selected ? '' : 'sm:max-w-[clamp(32rem,68vh,48rem)]'
                    }`}
                  >
                    {selected ? (
                      <LandingMediaDetails
                        item={selected}
                        onBack={() => setSelected(null)}
                        onClose={close}
                      />
                    ) : null}

                    {/* Kept mounted so results and scroll survive "back". */}
                    <div
                      className={
                        selected ? 'hidden' : 'flex min-h-0 flex-1 flex-col'
                      }
                    >
                      <div className="border-b border-line bg-elevated/45 px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="relative min-w-0 flex-1">
                            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-accent-bright" />
                            <input
                              ref={inputRef}
                              type="text"
                              inputMode="search"
                              enterKeyHint="search"
                              maxLength={100}
                              value={query}
                              onChange={(event) => setQuery(event.target.value)}
                              placeholder={copy.placeholder}
                              aria-label={copy.aria}
                              className="h-12 w-full min-w-0 rounded-2xl border border-line-strong bg-canvas pl-10 pr-3 text-sm font-medium text-ink placeholder:text-ink-muted transition focus:border-accent-bright focus:outline-none sm:text-base"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={close}
                            aria-label={t.library.search.closeSearch}
                            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-line-strong bg-surface text-lg text-ink transition hover:border-accent-bright/70 hover:bg-elevated"
                          >
                            <span aria-hidden="true">×</span>
                          </button>
                        </div>

                        {section === 'entertainment' ? (
                          <FilterPills
                            label={t.library.search.typeGroupAria}
                            options={formatOptions}
                            value={filter}
                            onChange={setFilter}
                          />
                        ) : section === 'books' ? (
                          <FilterPills
                            label={t.library.search.typeGroupAria}
                            options={shelfOptions}
                            value={shelf}
                            onChange={setShelf}
                          />
                        ) : (
                          <>
                            <FilterPills
                              label={t.games.platformFilterAria}
                              options={platformOptions}
                              value={platform}
                              onChange={setPlatform}
                            />
                            <FilterPills
                              label={t.games.genreFilterAria}
                              options={genreOptions}
                              value={genre}
                              onChange={setGenre}
                            />
                          </>
                        )}
                      </div>

                      <div
                        data-dialog-scroll
                        aria-live="polite"
                        className="min-h-0 flex-1 overflow-y-auto p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-5"
                      >
                        <UserSearchResults
                          users={foundUsers}
                          onNavigate={close}
                        />
                        {current?.failed ? (
                          <div
                            role="alert"
                            className="rounded-2xl border border-status-dropped/35 bg-status-dropped-soft px-4 py-3 text-xs font-medium text-status-dropped"
                          >
                            <p>{t.library.search.searchFailed}</p>
                            <button
                              type="button"
                              onClick={() => setOutcome(null)}
                              className="mt-2 font-semibold underline underline-offset-2"
                            >
                              {t.landing.search.retry}
                            </button>
                          </div>
                        ) : isSearching ||
                          (!requestKey && platformGames.isLoading) ? (
                          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                            {Array.from({ length: 12 }).map((_, index) => (
                              <div
                                key={index}
                                className="velvet-shimmer aspect-[2/3] rounded-xl"
                              />
                            ))}
                          </div>
                        ) : foundItems.length > 0 ? (
                          renderGrid(foundItems)
                        ) : !current && recommended.length > 0 ? (
                          <div className="flex min-w-0 flex-col sm:h-full">
                            <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-bold text-ink">
                              {t.library.search.recommendationsTitle}
                            </h3>
                            {renderGrid(recommended, true)}
                            <p className="mt-4 border-t border-line pt-3 text-center text-sm leading-relaxed text-ink-muted">
                              {copy.hint}
                            </p>
                          </div>
                        ) : foundUsers.length > 0 ? null : (
                          <div className="flex flex-col items-center py-10 text-center">
                            {current ? (
                              <EmptySearchArt section={section} />
                            ) : (
                              <EmptyStateArt
                                variant="frame"
                                className="h-20 w-20"
                              />
                            )}
                            <p
                              className={`mt-3 max-w-md break-words leading-relaxed text-ink-secondary ${current ? 'text-base font-medium sm:text-lg' : 'text-sm'}`}
                            >
                              {current
                                ? `${t.library.search.noResultsPrefix} “${trimmed}”${t.library.search.noResultsSuffix}`
                                : copy.hint}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </>
  );
}
