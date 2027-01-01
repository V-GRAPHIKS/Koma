'use client';

import { isManga } from '@/lib/books/manga';
import { toGame } from '@/lib/games/media-item';
import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  buildEntryLookupUrl,
  hasPersonalData,
  type LibraryChangeHandler,
} from '@/components/home/landing-library-button';
import { LandingDetailsDialog } from '@/components/home/landing-details-dialog';
import { useReloadRotationIndex } from '@/components/home/use-reload-rotation';
import { LibraryBookshelf } from '@/components/books/bookshelf';
import { BookFactsPage } from '@/components/books/book-facts-page';
import { BookStage } from '@/components/books/book-stage';
import { PublicBookPage } from '@/components/books/public-book-page';
import { LibraryBookStage } from '@/components/books/library-book-stage';
import { GameStage } from '@/components/games/game-stage';
import { useI18n } from '@/components/providers/preferences-provider';
import { AccountMenu } from '@/components/shared/account-menu';
import { EnlargeableAvatar } from '@/components/shared/enlargeable-avatar';
import { KomaLogo } from '@/components/shared/koma-logo';
import {
  EmptyStateArt,
  SPRING_MODAL,
  SlidingTabPill,
} from '@/components/shared/motion-primitives';
import { useDialogScroll } from '@/components/shared/use-dialog-scroll';
import { useFocusTrap } from '@/components/shared/use-focus-trap';
import { useSearchAllPages } from '@/components/shared/use-search-all-pages';
import { SectionTabs } from '@/components/shared/section-tabs';
import { useLocalizedEntries } from '@/components/shared/use-localized-titles';
import { LocaleControls } from '@/components/shared/locale-controls';
import {
  VirtualizedMediaGrid,
  type MediaGridViewMode,
} from '@/components/shared/virtualized-media-grid';
import { forgetUser } from '@/components/shared/last-user';
import { SkipLink } from '@/components/shared/skip-link';
import { SKIP_TARGET } from '@/components/shared/skip-target';
import { authClient } from '@/lib/auth-client';
import {
  computeAverageScore,
  getSection,
  LIBRARY_SECTIONS,
  type LibraryStatsSummary,
  type SectionSummaries,
  type SectionSummary,
} from '@/lib/entries/library-sections';
import { getRequestError } from '@/lib/i18n/request-error';
import type { MediaReferenceInput } from '@/lib/validation/entries';
import type { GameItem } from '@/types/games';
import type {
  EntryStatus,
  MediaType,
  SiteSection,
  UnifiedMediaItem,
  UserEntryDTO,
  UserEntryMediaDTO,
} from '@/types/media';
import { EntryCard, type EntryOptimisticPatch } from './entry-card';
import { FilmStage } from './film-stage';
import { EntryDetailModal } from './entry-detail-modal';
import {
  SectionSuggestions,
  SHELF_SUGGESTION_SETS,
} from './section-suggestions';
import { countSuggestionSets, LibrarySuggestions } from './library-suggestions';
import {
  buildMediaKey,
  MediaSearchBar,
  SpotlightSearchTrigger,
} from './media-search-bar';
import {
  computeUserInitials,
  ProfileSettingsModal,
  type EditableUserProfile,
} from './profile-settings-modal';
import type { RemoveMediaResult } from './remove-saved-button';
import { ClearLibraryButton } from './clear-library-button';
import { FriendsPanel, useFriends } from './friends-panel';
import { groupByStatus } from '@/lib/entries/status-order';
import { getLibraryVersion } from '@/lib/library-changes';

type StatusFilter = 'all' | EntryStatus;
type TypeFilter = 'all' | MediaType;
type SortOption = 'status' | 'updated_desc' | 'score_desc' | 'title_asc';

type WatchedTotals = Pick<
  LibraryStatsSummary,
  | 'totalMoviesWatched'
  | 'totalEpisodesWatched'
  | 'totalBooksRead'
  | 'totalPagesRead'
>;

/** What an entry adds to the totals: one movie, its episodes or its pages. */
function countWatched({
  media,
  status,
  progress,
}: UserEntryDTO): WatchedTotals {
  const isCompleted = status === 'completed' ? 1 : 0;
  const isBook = media.type === 'book';
  const hasEpisodes = media.type === 'tv' || media.type === 'anime';
  return {
    totalMoviesWatched: media.type === 'movie' ? isCompleted : 0,
    totalEpisodesWatched: hasEpisodes ? progress : 0,
    totalBooksRead: isBook ? isCompleted : 0,
    totalPagesRead: isBook && !isManga(media) ? progress : 0,
  };
}

function addWatched(
  stats: LibraryStatsSummary,
  watched: WatchedTotals,
  sign: 1 | -1,
): LibraryStatsSummary {
  const add = (key: keyof WatchedTotals) =>
    Math.max(0, stats[key] + sign * watched[key]);
  return {
    ...stats,
    totalMoviesWatched: add('totalMoviesWatched'),
    totalEpisodesWatched: add('totalEpisodesWatched'),
    totalBooksRead: add('totalBooksRead'),
    totalPagesRead: add('totalPagesRead'),
  };
}

type SectionsUpdate = (sections: SectionSummaries) => SectionSummaries;

/** Changes the counts of the section that holds this type of title. */
function updateCounts(
  type: MediaType,
  update: (
    counts: SectionSummary['statusCounts'],
  ) => SectionSummary['statusCounts'],
): SectionsUpdate {
  const key = getSection(type);
  return (sections) => ({
    ...sections,
    [key]: {
      ...sections[key],
      statusCounts: update(sections[key].statusCounts),
    },
  });
}

function updateStats(
  type: MediaType,
  update: (stats: LibraryStatsSummary) => LibraryStatsSummary,
): SectionsUpdate {
  const key = getSection(type);
  return (sections) => ({
    ...sections,
    [key]: { ...sections[key], stats: update(sections[key].stats) },
  });
}

function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  return (
    tagName === 'INPUT' ||
    tagName === 'TEXTAREA' ||
    tagName === 'SELECT' ||
    target.isContentEditable
  );
}

interface LibraryWorkspaceProps {
  user: EditableUserProfile;
  hasPassword?: boolean;
  initialEntries: UserEntryDTO[];
  initialNextCursor: string | null;
  savedMedia: MediaReferenceInput[];
  initialSection: SiteSection;
  initialSections: SectionSummaries;
  initialTypeCounts: Record<MediaType, number>;
  recommendations?: UnifiedMediaItem[];
  bookSuggestions: Promise<UnifiedMediaItem[]>;
  gameSuggestions: Promise<UnifiedMediaItem[]>;
}

interface EntriesPagePayload {
  items: UserEntryDTO[];
  nextCursor: string | null;
}

const STATUS_DOT_CLASSES: Record<StatusFilter, string> = {
  all: 'bg-accent-bright',
  watching: 'bg-status-watching',
  completed: 'bg-status-completed',
  planned: 'bg-status-planned',
  dropped: 'bg-status-abandoned',
};

const FORMAT_DOT_CLASSES: Record<TypeFilter, string> = {
  all: 'bg-ink-secondary',
  movie: 'bg-format-movie',
  tv: 'bg-format-tv',
  anime: 'bg-format-anime',
  book: 'bg-format-book',
  game: 'bg-format-game',
};

const VIEW_MODE_STORAGE_KEY = 'koma-library-view';
/** Books keep their own choice and start on the shelf. */
const BOOK_VIEW_MODE_STORAGE_KEY = 'koma-library-book-view';
const VIEW_MODE_EVENT = 'koma:view-mode-change';

function readStoredViewMode(): MediaGridViewMode {
  if (typeof window === 'undefined') {
    return 'gallery';
  }
  try {
    const raw = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (raw === 'compact' || raw === 'gallery') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'gallery';
}

type LibraryViewMode = MediaGridViewMode | 'shelf';

function readStoredBookViewMode(): LibraryViewMode {
  if (typeof window === 'undefined') {
    return 'shelf';
  }
  try {
    const raw = window.localStorage.getItem(BOOK_VIEW_MODE_STORAGE_KEY);
    if (raw === 'compact' || raw === 'gallery') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'shelf';
}

function subscribeViewMode(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === VIEW_MODE_STORAGE_KEY ||
      event.key === BOOK_VIEW_MODE_STORAGE_KEY
    ) {
      onStoreChange();
    }
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener(VIEW_MODE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(VIEW_MODE_EVENT, onStoreChange);
  };
}

/** Where a page ended, as it was when read: see `cursorStatus` in the API. */
function getCursorAnchor(items: readonly UserEntryDTO[]) {
  const last = items.at(-1);
  return last ? { status: last.status, updatedAt: last.updatedAt } : null;
}

const getEntryStatus = (entry: UserEntryDTO) => entry.status;

function mapSortParams(option: SortOption): {
  sort: 'status' | 'updated_at' | 'score' | 'title';
  order: 'asc' | 'desc';
} {
  if (option === 'status') {
    return { sort: 'status', order: 'desc' };
  }
  if (option === 'score_desc') {
    return { sort: 'score', order: 'desc' };
  }
  if (option === 'title_asc') {
    return { sort: 'title', order: 'asc' };
  }
  return { sort: 'updated_at', order: 'desc' };
}

function entryMatchesActiveFilters(
  entry: UserEntryDTO,
  statusFilter: StatusFilter,
  typeFilter: TypeFilter,
  section: SiteSection,
): boolean {
  if (getSection(entry.media.type) !== section) {
    return false;
  }
  if (statusFilter !== 'all' && entry.status !== statusFilter) {
    return false;
  }
  if (typeFilter !== 'all' && entry.media.type !== typeFilter) {
    return false;
  }
  return true;
}

function extractEntryMediaKey(entry: UserEntryDTO): string {
  return buildMediaKey(
    entry.media.source,
    entry.media.externalId,
    entry.media.type,
  );
}

function applyOptimisticPatch(
  entry: UserEntryDTO,
  patch: EntryOptimisticPatch,
  maxProgressMessage: (max: number) => string,
): { nextEntry: UserEntryDTO } | { error: string } {
  const totalEpisodes = entry.media.totalEpisodes;

  let nextStatus: EntryStatus = patch.status ?? entry.status;
  let nextProgress: number = patch.progress ?? entry.progress;
  const nextScore: number | null =
    patch.score !== undefined ? patch.score : entry.score;
  const nextReview: string | null =
    patch.review !== undefined ? patch.review : entry.review;

  if (
    patch.status === 'completed' &&
    patch.progress === undefined &&
    entry.progress === 0 &&
    totalEpisodes !== null
  ) {
    nextProgress = totalEpisodes;
  }

  if (totalEpisodes !== null && nextProgress > totalEpisodes) {
    return {
      error: maxProgressMessage(totalEpisodes),
    };
  }

  if (
    patch.progress !== undefined &&
    patch.status === undefined &&
    totalEpisodes !== null &&
    nextProgress === totalEpisodes
  ) {
    nextStatus = 'completed';
  }

  return {
    nextEntry: {
      ...entry,
      status: nextStatus,
      progress: nextProgress,
      score: nextScore,
      review: nextReview,
      isFavorite: patch.isFavorite ?? entry.isFavorite,
      // Like the server: starring a title does not count as an update.
      updatedAt: Object.keys(patch).some((field) => field !== 'isFavorite')
        ? new Date().toISOString()
        : entry.updatedAt,
    },
  };
}

function ToolbarSelectChevron() {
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

export function LibraryWorkspace({
  user,
  hasPassword = true,
  initialEntries,
  initialNextCursor,
  savedMedia,
  initialSection,
  initialSections,
  initialTypeCounts,
  recommendations = [],
  bookSuggestions,
  gameSuggestions,
}: LibraryWorkspaceProps) {
  const router = useRouter();
  const { t, intlLocale } = useI18n();

  const [entries, setEntries] = useState<UserEntryDTO[]>(initialEntries);
  const [nextCursor, setNextCursor] = useState<string | null>(
    initialNextCursor,
  );
  const cursorAnchorRef = useRef(getCursorAnchor(initialEntries));
  const [section, setSection] = useState<SiteSection>(initialSection);
  const [sections, setSections] = useState<SectionSummaries>(initialSections);
  const { statusCounts, stats: statsSummary } = sections[section];
  const [typeCounts, setTypeCounts] =
    useState<Record<MediaType, number>>(initialTypeCounts);
  const [knownMediaKeys, setKnownMediaKeys] = useState<Set<string>>(
    () =>
      new Set(
        savedMedia.map((media) =>
          buildMediaKey(media.source, media.externalId, media.type),
        ),
      ),
  );
  const [isLoadingFilter, setIsLoadingFilter] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [isFriendsView, setIsFriendsView] = useState(false);
  const friends = useFriends();
  const pendingFriendRequests = friends.lists?.incoming.length ?? 0;
  const [sortOption, setSortOption] = useState<SortOption>('status');
  const [localQuery, setLocalQuery] = useState('');
  const isBooksView = section === 'books';
  const mediaViewMode = useSyncExternalStore<MediaGridViewMode>(
    subscribeViewMode,
    readStoredViewMode,
    () => 'gallery',
  );
  const bookViewMode = useSyncExternalStore<LibraryViewMode>(
    subscribeViewMode,
    readStoredBookViewMode,
    () => 'shelf',
  );
  const viewMode = isBooksView ? bookViewMode : mediaViewMode;
  const gridViewMode: MediaGridViewMode =
    viewMode === 'shelf' ? 'gallery' : viewMode;

  const handleViewModeChange = useCallback(
    (nextMode: LibraryViewMode) => {
      try {
        window.localStorage.setItem(
          isBooksView ? BOOK_VIEW_MODE_STORAGE_KEY : VIEW_MODE_STORAGE_KEY,
          nextMode,
        );
      } catch {
        // Ignore storage write errors
      }
      window.dispatchEvent(new Event(VIEW_MODE_EVENT));
    },
    [isBooksView],
  );

  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  /** The book taken out of the shelf view. */
  const [openBookId, setOpenBookId] = useState<string | null>(null);
  const [openGame, setOpenGame] = useState<GameItem | null>(null);
  const [openFilm, setOpenFilm] = useState<UserEntryMediaDTO | null>(null);
  /** A suggested book, open before it is in the library. */
  const [suggestedBook, setSuggestedBook] = useState<UnifiedMediaItem | null>(
    null,
  );
  const [profileUser, setProfileUser] = useState<EditableUserProfile>(user);
  // The page stays mounted, so edits made on the profile page arrive as props.
  const [receivedUser, setReceivedUser] = useState(user);
  if (receivedUser !== user) {
    setReceivedUser(user);
    setProfileUser(user);
  }
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSpotlightOpen, setIsSpotlightOpen] = useState(false);
  // Kept here so the dialog survives the empty state when its title is added.
  const [suggestionDetails, setSuggestionDetails] =
    useState<UnifiedMediaItem | null>(null);
  const [isMobileFilterSheetOpen, setIsMobileFilterSheetOpen] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [addingKeys, setAddingKeys] = useState<Set<string>>(() => new Set());
  // Read here, not in the empty state, which unmounts when a filter changes.
  const suggestionsSetIndex = useReloadRotationIndex(
    'koma:library-suggestions-set',
    countSuggestionSets(recommendations.length),
  );
  const shelfSetIndex = useReloadRotationIndex(
    'koma:shelf-suggestions-set',
    SHELF_SUGGESTION_SETS,
  );
  // Read into state: the search must open at once, even while they load.
  const [shelfPools, setShelfPools] = useState<
    Record<'books' | 'games', UnifiedMediaItem[]>
  >({ books: [], games: [] });
  useEffect(() => {
    let isCurrent = true;
    const load = async (
      key: 'books' | 'games',
      pool: Promise<UnifiedMediaItem[]>,
    ) => {
      const items = await pool;
      if (isCurrent) {
        setShelfPools((prev) => ({ ...prev, [key]: items }));
      }
    };
    // Without them the search still works, so a failure needs no message.
    load('books', bookSuggestions).catch(() => {});
    load('games', gameSuggestions).catch(() => {});
    return () => {
      isCurrent = false;
    };
  }, [bookSuggestions, gameSuggestions]);
  const [toastError, setToastError] = useState<string | null>(null);
  const [toastSuccess, setToastSuccess] = useState<string | null>(null);
  const [copiedProfileLink, setCopiedProfileLink] = useState(false);

  const entriesRef = useRef<UserEntryDTO[]>(initialEntries);
  const statusFilterRef = useRef<StatusFilter>('all');
  const typeFilterRef = useRef<TypeFilter>('all');
  const sectionRef = useRef<SiteSection>(initialSection);
  const isInitialMountRef = useRef(true);
  const filterGenerationRef = useRef(0);
  const loadMoreAbortRef = useRef<AbortController | null>(null);
  const confirmedEntriesRef = useRef<Map<string, UserEntryDTO>>(
    new Map(initialEntries.map((entry) => [entry.id, entry])),
  );
  const trackedStatusRef = useRef<Map<string, EntryStatus>>(
    new Map(initialEntries.map((entry) => [entry.id, entry.status])),
  );
  const trackedWatchedRef = useRef<Map<string, WatchedTotals>>(
    new Map(initialEntries.map((entry) => [entry.id, countWatched(entry)])),
  );
  const trackedScoreRef = useRef<Map<string, number | null>>(
    new Map(initialEntries.map((entry) => [entry.id, entry.score])),
  );
  const localFilterInputRef = useRef<HTMLInputElement | null>(null);
  const filterSheetRef = useRef<HTMLDivElement | null>(null);
  const patchQueuesRef = useRef<Map<string, Promise<void>>>(new Map());
  const pendingMutationsCountRef = useRef<Map<string, number>>(new Map());
  const loadingCursorRef = useRef<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const successToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    entriesRef.current = entries;
  }, [entries]);

  useEffect(() => {
    statusFilterRef.current = statusFilter;
  }, [statusFilter]);

  useEffect(() => {
    typeFilterRef.current = typeFilter;
  }, [typeFilter]);

  useEffect(() => {
    sectionRef.current = section;
  }, [section]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const opensSettings = params.get('settings') === '1';
    const opensFriends = params.get('friends') === '1';
    if (!opensSettings && !opensFriends) {
      return;
    }

    // The address is cleaned in the same step that opens the view, so a cancelled
    // frame does not lose the request.
    const frameId = window.requestAnimationFrame(() => {
      params.delete('settings');
      params.delete('friends');
      const remaining = params.toString();
      const nextUrl = `${window.location.pathname}${remaining ? `?${remaining}` : ''}${window.location.hash}`;
      window.history.replaceState(null, '', nextUrl);

      if (opensSettings) {
        setIsProfileModalOpen(true);
      }
      if (opensFriends) {
        setIsFriendsView(true);
      }
    });
    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, []);

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (
        selectedEntryId !== null ||
        openBookId !== null ||
        openGame !== null ||
        openFilm !== null ||
        suggestedBook !== null ||
        suggestionDetails !== null ||
        isProfileModalOpen ||
        isMobileFilterSheetOpen
      ) {
        return;
      }

      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === 'k'
      ) {
        event.preventDefault();
        setIsSpotlightOpen((prev) => !prev);
        return;
      }

      if (isSpotlightOpen) {
        return;
      }

      if (
        event.key === '/' &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isEditableKeyboardTarget(event.target)
      ) {
        event.preventDefault();
        localFilterInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [
    isMobileFilterSheetOpen,
    isProfileModalOpen,
    isSpotlightOpen,
    selectedEntryId,
    openBookId,
    openGame,
    openFilm,
    suggestedBook,
    suggestionDetails,
  ]);

  useDialogScroll(isMobileFilterSheetOpen);
  useFocusTrap(isMobileFilterSheetOpen, filterSheetRef);

  useEffect(() => {
    if (!isMobileFilterSheetOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileFilterSheetOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileFilterSheetOpen]);

  useEffect(() => {
    return () => {
      loadMoreAbortRef.current?.abort();
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      if (successToastTimerRef.current) {
        clearTimeout(successToastTimerRef.current);
      }
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const showErrorToast = useCallback((message: string) => {
    setToastError(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastError(null);
    }, 5000);
  }, []);

  const showSuccessToast = useCallback((message: string) => {
    setToastSuccess(message);
    if (successToastTimerRef.current) {
      clearTimeout(successToastTimerRef.current);
    }
    successToastTimerRef.current = setTimeout(() => {
      setToastSuccess(null);
    }, 3200);
  }, []);

  const handleProfileUpdated = useCallback(
    (updated: EditableUserProfile) => {
      setProfileUser(updated);
      setFailedAvatarUrl(null);
      showSuccessToast(t.library.messages.profileUpdated);
    },
    [showSuccessToast, t.library.messages.profileUpdated],
  );

  const registerKnownMediaKeys = useCallback(
    (incomingEntries: readonly UserEntryDTO[]) => {
      if (incomingEntries.length === 0) {
        return;
      }

      setKnownMediaKeys((prev) => {
        let mutated = false;
        let next = prev;
        for (const entry of incomingEntries) {
          const key = extractEntryMediaKey(entry);
          if (!next.has(key)) {
            if (!mutated) {
              next = new Set(prev);
              mutated = true;
            }
            next.add(key);
          }
        }
        return next;
      });
    },
    [],
  );

  const transitionStatusCount = useCallback((entry: UserEntryDTO) => {
    const { id: entryId, status: nextStatus } = entry;
    const prevStatus = trackedStatusRef.current.get(entryId);
    if (prevStatus === nextStatus) {
      return;
    }
    trackedStatusRef.current.set(entryId, nextStatus);
    if (!prevStatus) {
      return;
    }
    setSections(
      updateCounts(entry.media.type, (prev) => ({
        ...prev,
        [prevStatus]: Math.max(0, prev[prevStatus] - 1),
        [nextStatus]: prev[nextStatus] + 1,
      })),
    );
  }, []);

  const transitionWatchedCount = useCallback((entry: UserEntryDTO) => {
    const prevWatched = trackedWatchedRef.current.get(entry.id);
    const nextWatched = countWatched(entry);
    trackedWatchedRef.current.set(entry.id, nextWatched);
    if (prevWatched === undefined) {
      return;
    }
    setSections(
      updateStats(entry.media.type, (prev) =>
        addWatched(addWatched(prev, nextWatched, 1), prevWatched, -1),
      ),
    );
  }, []);

  const transitionScoreSummary = useCallback((entry: UserEntryDTO) => {
    const { id: entryId, score: nextScore } = entry;
    if (!trackedScoreRef.current.has(entryId)) {
      trackedScoreRef.current.set(entryId, nextScore);
      return;
    }
    const prevScore = trackedScoreRef.current.get(entryId) ?? null;
    if (prevScore === nextScore) {
      return;
    }
    trackedScoreRef.current.set(entryId, nextScore);

    const ratedDelta =
      (nextScore !== null ? 1 : 0) - (prevScore !== null ? 1 : 0);
    const sumDelta = (nextScore ?? 0) - (prevScore ?? 0);

    setSections(
      updateStats(entry.media.type, (prev) => {
        const nextRatedCount = Math.max(0, prev.ratedCount + ratedDelta);
        const nextScoreSum = Math.max(0, prev.scoreSum + sumDelta);
        return {
          ...prev,
          ratedCount: nextRatedCount,
          scoreSum: nextScoreSum,
          averageScore: computeAverageScore(nextScoreSum, nextRatedCount),
        };
      }),
    );
  }, []);

  const buildQueryString = useCallback(
    (cursor?: string) => {
      const { sort, order } = mapSortParams(sortOption);
      const params = new URLSearchParams({
        sort,
        order,
        limit: '60',
      });

      if (statusFilter !== 'all') {
        params.set('status', statusFilter);
      }
      if (typeFilter !== 'all') {
        params.set('type', typeFilter);
      } else {
        params.set('section', section);
      }
      if (cursor) {
        params.set('cursor', cursor);
        if (sort === 'status' && cursorAnchorRef.current) {
          params.set('cursorStatus', cursorAnchorRef.current.status);
          params.set('cursorUpdatedAt', cursorAnchorRef.current.updatedAt);
        }
      }

      return params.toString();
    },
    [section, sortOption, statusFilter, typeFilter],
  );

  // Next keeps this page alive when leaving it: reload if the library changed
  // elsewhere in the meantime, so counts and entries are not stale.
  const seenLibraryVersionRef = useRef<number | null>(null);
  useEffect(() => {
    if (seenLibraryVersionRef.current === null) {
      seenLibraryVersionRef.current = getLibraryVersion();
    } else if (seenLibraryVersionRef.current !== getLibraryVersion()) {
      window.location.reload();
    }
  }, []);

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

    void (async () => {
      try {
        const response = await fetch(`/api/entries?${buildQueryString()}`, {
          method: 'GET',
          signal: controller.signal,
        });

        if (!response.ok) {
          const message = getRequestError(
            response.status,
            t.library.messages.filterFailed,
            t,
          );
          showErrorToast(message);
          return;
        }

        const page = (await response.json()) as EntriesPagePayload;

        const nextConfirmed = new Map<string, UserEntryDTO>();
        for (const [
          id,
          pendingCount,
        ] of pendingMutationsCountRef.current.entries()) {
          if (pendingCount > 0) {
            const pendingConfirmed = confirmedEntriesRef.current.get(id);
            if (pendingConfirmed) {
              nextConfirmed.set(id, pendingConfirmed);
            }
          }
        }
        for (const incoming of page.items) {
          if (!nextConfirmed.has(incoming.id)) {
            nextConfirmed.set(incoming.id, incoming);
          }
          if ((pendingMutationsCountRef.current.get(incoming.id) ?? 0) === 0) {
            trackedStatusRef.current.set(incoming.id, incoming.status);
            trackedWatchedRef.current.set(incoming.id, countWatched(incoming));
            trackedScoreRef.current.set(incoming.id, incoming.score);
          }
        }
        confirmedEntriesRef.current = nextConfirmed;

        registerKnownMediaKeys(page.items);
        entriesRef.current = page.items;
        setEntries(page.items);
        cursorAnchorRef.current = getCursorAnchor(page.items);
        setNextCursor(page.nextCursor);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        showErrorToast(t.library.messages.filterNetworkError);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingFilter(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [buildQueryString, registerKnownMediaKeys, showErrorToast, t]);

  const handleCopyPublicUrl = useCallback(async () => {
    try {
      const publicUrl = `${window.location.origin}/u/${profileUser.username}`;
      await navigator.clipboard.writeText(publicUrl);
      setCopiedProfileLink(true);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopiedProfileLink(false);
      }, 2200);
    } catch {
      showErrorToast(t.library.messages.copyFailed);
    }
  }, [profileUser.username, showErrorToast, t.library.messages.copyFailed]);

  const localizedEntries = useLocalizedEntries(entries);
  const visibleEntries = useMemo(() => {
    const normalizedQuery = localQuery.trim().toLowerCase();
    // Sorted here too: a changed status moves the title to its new group.
    const sorted =
      sortOption === 'status'
        ? groupByStatus(localizedEntries)
        : localizedEntries;
    if (!normalizedQuery) {
      return sorted;
    }

    // Found by the title that shows and by the one that is saved.
    const savedTitles = new Map(
      entries.map((entry) => [entry.id, entry.media.title]),
    );
    return sorted.filter((entry) =>
      [entry.media.title, savedTitles.get(entry.id)].some((title) =>
        title?.toLowerCase().includes(normalizedQuery),
      ),
    );
  }, [entries, localizedEntries, localQuery, sortOption]);

  const selectedEntry = useMemo(
    () =>
      selectedEntryId
        ? (localizedEntries.find((item) => item.id === selectedEntryId) ?? null)
        : null,
    [localizedEntries, selectedEntryId],
  );
  const openBook = openBookId
    ? (localizedEntries.find((entry) => entry.id === openBookId) ?? null)
    : null;

  const handleLoadMore = useCallback(() => {
    if (
      !nextCursor ||
      isLoadingMore ||
      isLoadingFilter ||
      loadingCursorRef.current === nextCursor
    ) {
      return;
    }

    const cursorToFetch = nextCursor;
    const generationAtStart = filterGenerationRef.current;
    const controller = new AbortController();
    loadMoreAbortRef.current?.abort();
    loadMoreAbortRef.current = controller;
    loadingCursorRef.current = cursorToFetch;
    setIsLoadingMore(true);

    void (async () => {
      try {
        const response = await fetch(
          `/api/entries?${buildQueryString(cursorToFetch)}`,
          {
            method: 'GET',
            signal: controller.signal,
          },
        );

        if (
          controller.signal.aborted ||
          generationAtStart !== filterGenerationRef.current
        ) {
          return;
        }

        if (!response.ok) {
          const message = getRequestError(
            response.status,
            t.library.messages.loadMoreFailed,
            t,
          );
          showErrorToast(message);
          return;
        }

        const page = (await response.json()) as EntriesPagePayload;
        if (generationAtStart !== filterGenerationRef.current) {
          return;
        }

        for (const incoming of page.items) {
          if (!confirmedEntriesRef.current.has(incoming.id)) {
            confirmedEntriesRef.current.set(incoming.id, incoming);
          }
          if ((pendingMutationsCountRef.current.get(incoming.id) ?? 0) === 0) {
            trackedStatusRef.current.set(incoming.id, incoming.status);
            trackedWatchedRef.current.set(incoming.id, countWatched(incoming));
            trackedScoreRef.current.set(incoming.id, incoming.score);
          }
        }
        registerKnownMediaKeys(page.items);

        setEntries((prev) => {
          const existingIds = new Set(prev.map((item) => item.id));
          const merged = [...prev];
          for (const incoming of page.items) {
            if (!existingIds.has(incoming.id)) {
              merged.push(incoming);
            }
          }
          entriesRef.current = merged;
          return merged;
        });
        cursorAnchorRef.current = getCursorAnchor(page.items);
        setNextCursor(page.nextCursor);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        showErrorToast(t.library.messages.loadMoreNetworkError);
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
    registerKnownMediaKeys,
    showErrorToast,
    t,
  ]);

  useSearchAllPages({
    query: localQuery,
    hasMatches: visibleEntries.length > 0,
    nextCursor,
    isLoading: isLoadingFilter || isLoadingMore,
    onLoadMore: handleLoadMore,
  });

  const applyCreatedEntry = useCallback(
    (created: UserEntryDTO) => {
      confirmedEntriesRef.current.set(created.id, created);
      trackedStatusRef.current.set(created.id, created.status);
      trackedWatchedRef.current.set(created.id, countWatched(created));
      trackedScoreRef.current.set(created.id, created.score);

      registerKnownMediaKeys([created]);

      if (
        entryMatchesActiveFilters(
          created,
          statusFilterRef.current,
          typeFilterRef.current,
          sectionRef.current,
        )
      ) {
        setEntries((prev) => {
          const next = [
            created,
            ...prev.filter((existing) => existing.id !== created.id),
          ];
          entriesRef.current = next;
          return next;
        });
      }
    },
    [registerKnownMediaKeys],
  );

  const handleAddMedia = useCallback(
    async (item: UnifiedMediaItem) => {
      const mediaKey = buildMediaKey(item.source, item.externalId, item.type);
      setAddingKeys((prev) => new Set(prev).add(mediaKey));
      setSections(
        updateCounts(item.type, (prev) => ({
          ...prev,
          all: prev.all + 1,
          planned: prev.planned + 1,
        })),
      );
      setTypeCounts((prev) => ({
        ...prev,
        [item.type]: prev[item.type] + 1,
      }));

      try {
        const response = await fetch('/api/entries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            media: {
              externalId: item.externalId,
              source: item.source,
              type: item.type,
            },
            status: 'planned',
            progress: 0,
          }),
        });

        if (!response.ok) {
          setSections(
            updateCounts(item.type, (prev) => ({
              ...prev,
              all: Math.max(0, prev.all - 1),
              planned: Math.max(0, prev.planned - 1),
            })),
          );
          setTypeCounts((prev) => ({
            ...prev,
            [item.type]: Math.max(0, prev[item.type] - 1),
          }));
          const message = getRequestError(
            response.status,
            response.status === 409
              ? t.library.messages.alreadyAdded
              : t.library.messages.addFailed,
            t,
          );
          showErrorToast(message);
          return;
        }

        const created = (await response.json()) as UserEntryDTO;

        if (created.score !== null) {
          setSections(
            updateStats(item.type, (prev) => {
              const nextRatedCount = prev.ratedCount + 1;
              const nextScoreSum = prev.scoreSum + (created.score ?? 0);
              return {
                ...prev,
                ratedCount: nextRatedCount,
                scoreSum: nextScoreSum,
                averageScore: computeAverageScore(nextScoreSum, nextRatedCount),
              };
            }),
          );
        }

        if (created.status !== 'planned') {
          setSections(
            updateCounts(item.type, (prev) => ({
              ...prev,
              planned: Math.max(0, prev.planned - 1),
              [created.status]: prev[created.status] + 1,
            })),
          );
        }

        applyCreatedEntry(created);
      } catch {
        setSections(
          updateCounts(item.type, (prev) => ({
            ...prev,
            all: Math.max(0, prev.all - 1),
            planned: Math.max(0, prev.planned - 1),
          })),
        );
        setTypeCounts((prev) => ({
          ...prev,
          [item.type]: Math.max(0, prev[item.type] - 1),
        }));
        showErrorToast(t.library.messages.addNetworkError);
      } finally {
        setAddingKeys((prev) => {
          const next = new Set(prev);
          next.delete(mediaKey);
          return next;
        });
      }
    },
    [applyCreatedEntry, showErrorToast, t],
  );

  const handleUpdateEntry = useCallback(
    (entryId: string, patch: EntryOptimisticPatch) => {
      const previousIndex = entriesRef.current.findIndex(
        (item) => item.id === entryId,
      );
      if (previousIndex === -1) {
        return;
      }

      const current = entriesRef.current[previousIndex];
      if (!current) {
        return;
      }

      const optimisticResult = applyOptimisticPatch(
        current,
        patch,
        (max) =>
          `${t.library.messages.maxProgressPrefix} ${max} ${t.library.messages.maxProgressSuffix}`,
      );
      if ('error' in optimisticResult) {
        showErrorToast(optimisticResult.error);
        return;
      }

      if (!confirmedEntriesRef.current.has(entryId)) {
        confirmedEntriesRef.current.set(entryId, current);
      }
      if (!trackedStatusRef.current.has(entryId)) {
        trackedStatusRef.current.set(entryId, current.status);
      }
      if (!trackedWatchedRef.current.has(entryId)) {
        trackedWatchedRef.current.set(entryId, countWatched(current));
      }
      if (!trackedScoreRef.current.has(entryId)) {
        trackedScoreRef.current.set(entryId, current.score);
      }

      transitionStatusCount(optimisticResult.nextEntry);
      transitionWatchedCount(optimisticResult.nextEntry);
      transitionScoreSummary(optimisticResult.nextEntry);

      const remainsVisible = entryMatchesActiveFilters(
        optimisticResult.nextEntry,
        statusFilterRef.current,
        typeFilterRef.current,
        sectionRef.current,
      );

      const nextList = remainsVisible
        ? entriesRef.current.map((item) =>
            item.id === entryId ? optimisticResult.nextEntry : item,
          )
        : entriesRef.current.filter((item) => item.id !== entryId);

      entriesRef.current = nextList;
      setEntries(nextList);

      const previousCount = pendingMutationsCountRef.current.get(entryId) ?? 0;
      pendingMutationsCountRef.current.set(entryId, previousCount + 1);

      const previousQueue =
        patchQueuesRef.current.get(entryId) ?? Promise.resolve();

      const restoreConfirmedEntry = (fallbackConfirmed: UserEntryDTO) => {
        transitionStatusCount(fallbackConfirmed);
        transitionWatchedCount(fallbackConfirmed);
        transitionScoreSummary(fallbackConfirmed);

        setEntries((prev) => {
          const matchesNow = entryMatchesActiveFilters(
            fallbackConfirmed,
            statusFilterRef.current,
            typeFilterRef.current,
            sectionRef.current,
          );
          const alreadyPresent = prev.some((item) => item.id === entryId);

          let next: UserEntryDTO[];
          if (matchesNow) {
            if (alreadyPresent) {
              next = prev.map((item) =>
                item.id === entryId ? fallbackConfirmed : item,
              );
            } else {
              next = [...prev];
              const insertAt = Math.min(previousIndex, next.length);
              next.splice(insertAt, 0, fallbackConfirmed);
            }
          } else {
            next = alreadyPresent
              ? prev.filter((item) => item.id !== entryId)
              : prev;
          }

          entriesRef.current = next;
          return next;
        });
      };

      const nextQueue = previousQueue
        .catch(() => {
          // Isolate previous failure so the queue remains operable
        })
        .then(async () => {
          try {
            const response = await fetch(`/api/entries/${entryId}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(patch),
            });

            if (!response.ok) {
              const message = getRequestError(
                response.status,
                t.library.messages.updateFailed,
                t,
              );
              const remaining =
                (pendingMutationsCountRef.current.get(entryId) ?? 1) - 1;
              const fallbackConfirmed =
                confirmedEntriesRef.current.get(entryId);
              if (fallbackConfirmed && remaining <= 0) {
                restoreConfirmedEntry(fallbackConfirmed);
              }
              showErrorToast(message);
              return;
            }

            const serverConfirmed = (await response.json()) as UserEntryDTO;
            confirmedEntriesRef.current.set(entryId, serverConfirmed);

            const remaining =
              (pendingMutationsCountRef.current.get(entryId) ?? 1) - 1;
            if (remaining <= 0) {
              transitionStatusCount(serverConfirmed);
              transitionWatchedCount(serverConfirmed);
              transitionScoreSummary(serverConfirmed);
              setEntries((prev) => {
                const matchesNow = entryMatchesActiveFilters(
                  serverConfirmed,
                  statusFilterRef.current,
                  typeFilterRef.current,
                  sectionRef.current,
                );
                let next: UserEntryDTO[];
                if (matchesNow) {
                  next = prev.map((item) =>
                    item.id === entryId ? serverConfirmed : item,
                  );
                } else {
                  next = prev.filter((item) => item.id !== entryId);
                }
                entriesRef.current = next;
                return next;
              });
            }
          } catch {
            const remaining =
              (pendingMutationsCountRef.current.get(entryId) ?? 1) - 1;
            const fallbackConfirmed = confirmedEntriesRef.current.get(entryId);
            if (fallbackConfirmed && remaining <= 0) {
              restoreConfirmedEntry(fallbackConfirmed);
            }
            showErrorToast(t.library.messages.updateRollbackNetworkError);
          } finally {
            const updatedRemaining = Math.max(
              0,
              (pendingMutationsCountRef.current.get(entryId) ?? 1) - 1,
            );
            if (updatedRemaining === 0) {
              pendingMutationsCountRef.current.delete(entryId);
            } else {
              pendingMutationsCountRef.current.set(entryId, updatedRemaining);
            }
          }
        });

      patchQueuesRef.current.set(entryId, nextQueue);
    },
    [
      showErrorToast,
      transitionWatchedCount,
      transitionScoreSummary,
      transitionStatusCount,
      t,
    ],
  );

  /** Takes an entry out of the page: list, counts and stats. */
  const applyEntryRemoval = useCallback((entry: UserEntryDTO) => {
    const deletedStatus =
      trackedStatusRef.current.get(entry.id) ?? entry.status;
    const deletedWatched =
      trackedWatchedRef.current.get(entry.id) ?? countWatched(entry);
    const deletedScore = trackedScoreRef.current.has(entry.id)
      ? (trackedScoreRef.current.get(entry.id) ?? null)
      : entry.score;
    const deletedType = entry.media.type;
    const mediaKey = extractEntryMediaKey(entry);

    trackedStatusRef.current.delete(entry.id);
    trackedWatchedRef.current.delete(entry.id);
    trackedScoreRef.current.delete(entry.id);
    setSections(
      updateCounts(entry.media.type, (prev) => ({
        ...prev,
        all: Math.max(0, prev.all - 1),
        [deletedStatus]: Math.max(0, prev[deletedStatus] - 1),
      })),
    );
    setTypeCounts((prev) => ({
      ...prev,
      [deletedType]: Math.max(0, prev[deletedType] - 1),
    }));
    setSections(
      updateStats(entry.media.type, (prev) => {
        const nextRatedCount =
          deletedScore !== null
            ? Math.max(0, prev.ratedCount - 1)
            : prev.ratedCount;
        const nextScoreSum =
          deletedScore !== null
            ? Math.max(0, prev.scoreSum - deletedScore)
            : prev.scoreSum;
        return {
          ...addWatched(prev, deletedWatched, -1),
          ratedCount: nextRatedCount,
          scoreSum: nextScoreSum,
          averageScore: computeAverageScore(nextScoreSum, nextRatedCount),
        };
      }),
    );
    setKnownMediaKeys((prev) => {
      if (!prev.has(mediaKey)) {
        return prev;
      }
      const next = new Set(prev);
      next.delete(mediaKey);
      return next;
    });

    const remaining = entriesRef.current.filter((item) => item.id !== entry.id);
    entriesRef.current = remaining;
    setEntries(remaining);
  }, []);

  /** Already saved by the details window: only the page has to catch up. */
  const handleLibraryChange = useCallback<LibraryChangeHandler>(
    (change, entry) => {
      if (change === 'removed') {
        applyEntryRemoval(entry);
        confirmedEntriesRef.current.delete(entry.id);
        return;
      }

      setSections(
        updateCounts(entry.media.type, (prev) => ({
          ...prev,
          all: prev.all + 1,
          [entry.status]: prev[entry.status] + 1,
        })),
      );
      setTypeCounts((prev) => ({
        ...prev,
        [entry.media.type]: prev[entry.media.type] + 1,
      }));
      applyCreatedEntry(entry);
    },
    [applyCreatedEntry, applyEntryRemoval],
  );

  /** Looks the entry up first: the title may not be among the loaded ones. */
  const handleRemoveMedia = useCallback(
    async (
      item: UnifiedMediaItem,
      isConfirmed: boolean,
    ): Promise<RemoveMediaResult> => {
      try {
        const lookup = await fetch(buildEntryLookupUrl(item));
        if (!lookup.ok) {
          showErrorToast(t.library.messages.deleteFailed);
          return 'failed';
        }

        const { entry } = (await lookup.json()) as {
          entry: UserEntryDTO | null;
        };
        if (!entry) {
          // Already removed elsewhere: only the label is out of date.
          setKnownMediaKeys((prev) => {
            const next = new Set(prev);
            next.delete(buildMediaKey(item.source, item.externalId, item.type));
            return next;
          });
          return 'removed';
        }
        if (hasPersonalData(entry) && !isConfirmed) {
          return 'needs-confirmation';
        }

        const response = await fetch(`/api/entries/${entry.id}`, {
          method: 'DELETE',
        });
        if (!response.ok && response.status !== 404) {
          showErrorToast(t.library.messages.deleteFailed);
          return 'failed';
        }
        handleLibraryChange('removed', entry);
        return 'removed';
      } catch {
        showErrorToast(t.library.messages.deleteRollbackNetworkError);
        return 'failed';
      }
    },
    [
      handleLibraryChange,
      showErrorToast,
      t.library.messages.deleteFailed,
      t.library.messages.deleteRollbackNetworkError,
    ],
  );

  const handleDeleteEntry = useCallback(
    (entryId: string) => {
      const currentList = entriesRef.current;
      const previousIndex = currentList.findIndex(
        (item) => item.id === entryId,
      );
      if (previousIndex === -1) {
        return;
      }

      const confirmedSnapshot =
        confirmedEntriesRef.current.get(entryId) ?? currentList[previousIndex];
      if (!confirmedSnapshot) {
        return;
      }

      applyEntryRemoval(confirmedSnapshot);
      if (selectedEntryId === entryId) {
        setSelectedEntryId(null);
      }

      const rollbackDelete = () => {
        const latestConfirmed =
          confirmedEntriesRef.current.get(entryId) ?? confirmedSnapshot;
        trackedStatusRef.current.set(entryId, latestConfirmed.status);
        trackedWatchedRef.current.set(entryId, countWatched(latestConfirmed));
        trackedScoreRef.current.set(entryId, latestConfirmed.score);
        setSections(
          updateCounts(latestConfirmed.media.type, (prev) => ({
            ...prev,
            all: prev.all + 1,
            [latestConfirmed.status]: prev[latestConfirmed.status] + 1,
          })),
        );
        setTypeCounts((prev) => ({
          ...prev,
          [latestConfirmed.media.type]: prev[latestConfirmed.media.type] + 1,
        }));
        setSections(
          updateStats(latestConfirmed.media.type, (prev) => {
            const nextRatedCount =
              latestConfirmed.score !== null
                ? prev.ratedCount + 1
                : prev.ratedCount;
            const nextScoreSum =
              latestConfirmed.score !== null
                ? prev.scoreSum + latestConfirmed.score
                : prev.scoreSum;
            return {
              ...addWatched(prev, countWatched(latestConfirmed), 1),
              ratedCount: nextRatedCount,
              scoreSum: nextScoreSum,
              averageScore: computeAverageScore(nextScoreSum, nextRatedCount),
            };
          }),
        );
        registerKnownMediaKeys([latestConfirmed]);

        if (
          entryMatchesActiveFilters(
            latestConfirmed,
            statusFilterRef.current,
            typeFilterRef.current,
            sectionRef.current,
          )
        ) {
          setEntries((prev) => {
            if (prev.some((item) => item.id === latestConfirmed.id)) {
              return prev;
            }
            const restored = [...prev];
            const insertAt = Math.min(previousIndex, restored.length);
            restored.splice(insertAt, 0, latestConfirmed);
            entriesRef.current = restored;
            return restored;
          });
        }
      };

      const previousQueue =
        patchQueuesRef.current.get(entryId) ?? Promise.resolve();

      const deleteChain = previousQueue
        .catch(() => {})
        .then(async () => {
          try {
            const response = await fetch(`/api/entries/${entryId}`, {
              method: 'DELETE',
            });

            if (!response.ok) {
              const message = getRequestError(
                response.status,
                t.library.messages.deleteFailed,
                t,
              );
              rollbackDelete();
              showErrorToast(message);
              return;
            }

            confirmedEntriesRef.current.delete(entryId);
            patchQueuesRef.current.delete(entryId);
            pendingMutationsCountRef.current.delete(entryId);
          } catch {
            rollbackDelete();
            showErrorToast(t.library.messages.deleteRollbackNetworkError);
          }
        });

      patchQueuesRef.current.set(entryId, deleteChain);
    },
    [
      applyEntryRemoval,
      registerKnownMediaKeys,
      selectedEntryId,
      showErrorToast,
      t,
    ],
  );

  /** Throws on failure. A full reload then starts every count from zero. */
  const handleClearLibrary = useCallback(async () => {
    // A change still being saved must not reach the server after the clearing.
    await Promise.allSettled(patchQueuesRef.current.values());
    const response = await fetch(`/api/entries/all?section=${section}`, {
      method: 'DELETE',
    });
    if (!response.ok) {
      throw new Error(`Clearing failed with HTTP ${response.status}.`);
    }
    window.location.reload();
  }, [section]);

  async function handleSignOut(): Promise<boolean> {
    try {
      await authClient.signOut();
      forgetUser();
      router.push('/login');
      router.refresh();
      return true;
    } catch {
      showErrorToast(t.library.messages.signOutFailed);
      return false;
    }
  }

  function handleSectionChange(next: SiteSection) {
    setIsFriendsView(false);
    if (next === section) {
      return;
    }
    setSection(next);
    setStatusFilter('all');
    setTypeFilter('all');
    setLocalQuery('');
    // Nothing of the previous section stays while the next one loads.
    entriesRef.current = [];
    setEntries([]);
    setNextCursor(null);
    setIsLoadingFilter(true);

    const params = new URLSearchParams(window.location.search);
    if (next === 'entertainment') {
      params.delete('section');
    } else {
      params.set('section', next);
    }
    const query = params.toString();
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${query ? `?${query}` : ''}`,
    );
  }

  function handleFocusSearchMobile() {
    setIsSpotlightOpen(true);
  }

  const statusTabs: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: t.common.statuses.all },
    {
      value: 'watching',
      label:
        section === 'books'
          ? t.common.statuses.reading
          : section === 'games'
            ? t.common.statuses.playing
            : t.common.statuses.watching,
    },
    { value: 'completed', label: t.common.statuses.completedPlural },
    { value: 'planned', label: t.common.statuses.plannedPlural },
    { value: 'dropped', label: t.common.statuses.droppedPlural },
  ];

  const typeFilters: { value: TypeFilter; label: string; count: number }[] = [
    {
      value: 'all',
      label: t.common.formats.all,
      count: statusCounts.all,
    },
    {
      value: 'movie',
      label: t.common.formats.movies,
      count: typeCounts.movie,
    },
    {
      value: 'tv',
      label: t.common.formats.tvPlural,
      count: typeCounts.tv,
    },
    {
      value: 'anime',
      label: t.common.formats.animePlural,
      count: typeCounts.anime,
    },
  ];

  const sortOptions: { value: SortOption; label: string }[] = [
    { value: 'status', label: t.common.sorts.byStatus },
    { value: 'updated_desc', label: t.common.sorts.recent },
    { value: 'score_desc', label: t.common.sorts.topScore },
    { value: 'title_asc', label: t.common.sorts.titleAsc },
  ];

  const initials = computeUserInitials(profileUser.name, profileUser.username);
  const ownProfileLabel = profileUser.isPrivate
    ? t.library.privateProfile
    : t.library.publicProfile;
  const totalForFormatBar = Math.max(
    1,
    typeCounts.movie + typeCounts.tv + typeCounts.anime,
  );
  const hasAnyEntries = statusCounts.all > 0;
  // The count already includes a title still being added, the list does not.
  const isSectionEmpty =
    !hasAnyEntries ||
    (entries.length === 0 &&
      statusFilter === 'all' &&
      typeFilter === 'all' &&
      localQuery.trim().length === 0);
  const summary: { label: string; value: string; isScore?: boolean }[] = [
    ...(section === 'books'
      ? [
          { label: t.books.read, count: statsSummary.totalBooksRead },
          { label: t.books.pagesRead, count: statsSummary.totalPagesRead },
        ]
      : section === 'games'
        ? [{ label: t.games.completed, count: statusCounts.completed }]
        : [
            {
              label: t.library.moviesWatched,
              count: statsSummary.totalMoviesWatched,
            },
            {
              label: t.library.episodesAccumulated,
              count: statsSummary.totalEpisodesWatched,
            },
          ]
    ).map(({ label, count }) => ({
      label,
      value: count.toLocaleString(intlLocale),
    })),
    {
      label: t.library.averageScoreLabel,
      value:
        statsSummary.averageScore !== null
          ? `★ ${statsSummary.averageScore.toFixed(1)}`
          : '—',
      isScore: true,
    },
  ];
  const hasAvatarImage =
    Boolean(profileUser.avatarUrl) && failedAvatarUrl !== profileUser.avatarUrl;
  const activeMobileFiltersCount =
    (typeFilter !== 'all' ? 1 : 0) +
    (sortOption !== 'status' ? 1 : 0) +
    (viewMode !== (isBooksView ? 'shelf' : 'gallery') ? 1 : 0);

  return (
    <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col overflow-x-clip bg-canvas pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-ink lg:pb-12">
      {/* Unified Sticky Command Header */}
      <SkipLink />
      <header className="velvet-glass sticky top-0 z-30 border-b border-line">
        <div className="mx-auto flex h-14 w-full max-w-[1920px] items-center justify-between gap-3 px-3 sm:px-6 lg:h-16 lg:px-8">
          <div className="flex min-w-0 shrink-0 items-center gap-3">
            <Link
              href="/"
              aria-label="Koma"
              className="group inline-flex h-9 shrink-0 items-center"
            >
              <span className="inline-flex sm:hidden">
                <KomaLogo variant="full" size="sm" />
              </span>
              <span className="hidden sm:inline-flex">
                <KomaLogo variant="full" size="md" />
              </span>
            </Link>
          </div>

          {/* Desktop Center-Left Spotlight Trigger (zero duplicate profile links) */}
          <div className="hidden min-w-0 flex-1 items-center justify-start pl-4 lg:flex">
            <div className="w-full max-w-xl">
              <SpotlightSearchTrigger
                section={section}
                onClick={() => setIsSpotlightOpen(true)}
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LocaleControls />
            <AccountMenu
              user={profileUser}
              currentRoute="library"
              onOpenSettings={() => setIsProfileModalOpen(true)}
              onOpenFriends={() => {
                setIsFriendsView(true);
                window.scrollTo({ top: 0 });
              }}
              onSignOut={handleSignOut}
            />
          </div>
        </div>
      </header>
      {LIBRARY_SECTIONS.length > 1 ? (
        <SectionTabs
          active={section}
          sections={LIBRARY_SECTIONS}
          onSelect={handleSectionChange}
        />
      ) : null}

      <div className="mx-auto flex w-full min-w-0 max-w-[1920px] flex-1">
        {/* Desktop Refined Editorial Sidebar (256px) */}
        <aside className="hidden w-[256px] shrink-0 border-r border-line bg-surface/95 lg:block dark:bg-canvas">
          <div className="sticky top-16 flex h-[calc(100vh-4rem)] flex-col justify-between overflow-y-auto px-4 py-5">
            <div className="space-y-6">
              {/* Clean User Card with Iconic Actions */}
              <div className="velvet-surface space-y-3 rounded-2xl p-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  {hasAvatarImage && profileUser.avatarUrl ? (
                    <EnlargeableAvatar
                      src={profileUser.avatarUrl}
                      name={profileUser.name}
                      onError={() => setFailedAvatarUrl(profileUser.avatarUrl)}
                      buttonClassName="shrink-0 rounded-xl"
                      imageClassName="h-11 w-11 rounded-xl border border-line-strong object-cover shadow-xs"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-accent/35 bg-accent-soft font-display text-sm font-bold text-accent-bright">
                      {initials}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm font-bold text-ink">
                      {profileUser.name}
                    </p>
                    <p className="truncate text-xs text-ink-muted">
                      @{profileUser.username}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="grid gap-1.5">
                    <Link
                      href={`/u/${profileUser.username}`}
                      aria-label={ownProfileLabel}
                      title={ownProfileLabel}
                      className="inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-line-strong bg-surface px-2 text-xs font-semibold text-ink shadow-xs transition hover:border-accent-bright/60 hover:bg-elevated hover:text-accent-bright dark:bg-elevated/80"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 16 16"
                        fill="none"
                        className="h-3.5 w-3.5 shrink-0"
                      >
                        <path
                          d="M6.5 3.5H3.75A1.25 1.25 0 0 0 2.5 4.75v7.5A1.25 1.25 0 0 0 3.75 13.5h7.5a1.25 1.25 0 0 0 1.25-1.25V9.5M9.5 2.5h4v4M13.25 2.75L7 9"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span className="truncate">{ownProfileLabel}</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => void handleCopyPublicUrl()}
                      aria-label={t.library.copyLinkAria}
                      title={
                        copiedProfileLink
                          ? t.library.copied
                          : t.library.copyLink
                      }
                      className={`inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-semibold transition ${
                        copiedProfileLink
                          ? 'border-status-completed/55 bg-status-completed-soft text-status-completed'
                          : 'border-line-strong bg-surface text-ink shadow-xs hover:border-accent-bright/60 hover:bg-elevated dark:bg-elevated/80'
                      }`}
                    >
                      {copiedProfileLink ? (
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 16 16"
                          fill="none"
                          className="h-3.5 w-3.5 shrink-0"
                        >
                          <path
                            d="M3.5 8.5l3 3 6-6.5"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : (
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 16 16"
                          fill="none"
                          className="h-3.5 w-3.5 shrink-0"
                        >
                          <rect
                            x="5.5"
                            y="5.5"
                            width="7.5"
                            height="7.5"
                            rx="1.5"
                            stroke="currentColor"
                            strokeWidth="1.4"
                          />
                          <path
                            d="M10.5 5.5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5"
                            stroke="currentColor"
                            strokeWidth="1.4"
                          />
                        </svg>
                      )}
                      <span className="truncate">
                        {copiedProfileLink
                          ? t.library.copied
                          : t.library.copyLink}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="button"
                aria-pressed={isFriendsView}
                onClick={() => setIsFriendsView(true)}
                className={`flex h-10 w-full items-center justify-between rounded-xl px-2.5 text-xs font-semibold leading-none transition ${
                  isFriendsView
                    ? 'bg-accent text-accent-ink shadow-xs'
                    : 'border border-line-strong bg-surface text-ink shadow-xs hover:border-accent-bright/60 hover:bg-elevated'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    fill="none"
                    className="h-4 w-4 shrink-0"
                  >
                    <path
                      d="M7.5 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 16.5c.6-2.7 2.7-4 5.5-4s4.9 1.3 5.5 4M13 3.8a2.8 2.8 0 0 1 0 5.4M15 12.8c1.6.6 2.6 1.8 3 3.7"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  {t.friends.title}
                </span>
                {pendingFriendRequests > 0 ? (
                  <span
                    aria-label={`${pendingFriendRequests} ${t.friends.pendingAria}`}
                    className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1.5 text-xs font-bold tabular-nums text-black"
                  >
                    {pendingFriendRequests}
                  </span>
                ) : (
                  <span className="text-xs tabular-nums opacity-70">
                    {friends.lists?.friends.length ?? ''}
                  </span>
                )}
              </button>

              {/* Status Navigation with SlidingTabPill */}
              <nav
                aria-label={t.library.statusSectionTitle}
                className="space-y-1"
              >
                <p className="px-2.5 pb-1 text-xs font-semibold text-ink-muted">
                  {t.library.statusSectionTitle}
                </p>
                {statusTabs.map((tab) => {
                  const isActive = !isFriendsView && statusFilter === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        setIsFriendsView(false);
                        setStatusFilter(tab.value);
                      }}
                      className={`relative flex h-9 w-full items-center justify-between rounded-xl px-2.5 text-xs font-medium leading-none transition ${
                        isActive
                          ? 'font-semibold text-accent-ink'
                          : 'text-ink-secondary hover:bg-surface hover:text-ink'
                      }`}
                    >
                      {isActive ? (
                        <SlidingTabPill
                          layoutId="library-sidebar-status-pill"
                          className="absolute inset-0 rounded-xl bg-accent shadow-xs"
                        />
                      ) : null}
                      <span className="relative z-10 inline-flex items-center gap-2.5 truncate">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            isActive
                              ? 'bg-accent-ink'
                              : STATUS_DOT_CLASSES[tab.value]
                          }`}
                        />
                        <span className="truncate">{tab.label}</span>
                      </span>
                      <span
                        className={`relative z-10 text-xs tabular-nums ${
                          isActive
                            ? 'font-bold text-accent-ink/90'
                            : 'text-ink-muted'
                        }`}
                      >
                        {statusCounts[tab.value]}
                      </span>
                    </button>
                  );
                })}
              </nav>

              {/* Format Navigation */}
              {section === 'entertainment' ? (
                <nav
                  aria-label={t.library.formatSectionTitle}
                  className="space-y-1"
                >
                  <p className="px-2.5 pb-1 text-xs font-semibold text-ink-muted">
                    {t.library.formatSectionTitle}
                  </p>
                  {typeFilters.map((format) => {
                    const isActive = typeFilter === format.value;
                    return (
                      <button
                        key={format.value}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => {
                          setIsFriendsView(false);
                          setTypeFilter(format.value);
                        }}
                        className={`relative flex h-9 w-full items-center justify-between rounded-xl px-2.5 text-xs font-medium leading-none transition ${
                          isActive
                            ? 'bg-surface font-semibold text-ink ring-1 ring-line-strong'
                            : 'text-ink-secondary hover:bg-surface/70 hover:text-ink'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5 truncate">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${FORMAT_DOT_CLASSES[format.value]}`}
                          />
                          <span className="truncate">{format.label}</span>
                        </span>
                        <span className="text-xs tabular-nums text-ink-muted">
                          {format.count}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              ) : null}
            </div>

            {/* Compact Summary Footer */}
            <div className="mt-6 space-y-3 border-t border-line pt-4">
              <dl className="space-y-1.5 text-sm">
                {summary.map(({ label, value, isScore }) => (
                  <div
                    key={label}
                    className="flex items-baseline justify-between gap-3"
                  >
                    <dt className="text-ink-secondary">{label}</dt>
                    <dd
                      className={`font-bold tabular-nums ${isScore ? 'text-gold' : 'text-ink'}`}
                    >
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              {section === 'entertainment' ? (
                <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                  {hasAnyEntries ? (
                    <>
                      {typeCounts.movie > 0 ? (
                        <div
                          className="bg-format-movie transition-all"
                          style={{
                            width: `${(typeCounts.movie / totalForFormatBar) * 100}%`,
                          }}
                        />
                      ) : null}
                      {typeCounts.tv > 0 ? (
                        <div
                          className="bg-format-tv transition-all"
                          style={{
                            width: `${(typeCounts.tv / totalForFormatBar) * 100}%`,
                          }}
                        />
                      ) : null}
                      {typeCounts.anime > 0 ? (
                        <div
                          className="bg-format-anime transition-all"
                          style={{
                            width: `${(typeCounts.anime / totalForFormatBar) * 100}%`,
                          }}
                        />
                      ) : null}
                    </>
                  ) : null}
                </div>
              ) : null}

              {statusCounts.all > 0 ? (
                <ClearLibraryButton
                  section={section}
                  variant="sidebar"
                  total={statusCounts.all}
                  onClear={handleClearLibrary}
                />
              ) : null}
            </div>
          </div>
        </aside>

        {/* Main Workspace Canvas */}
        <main
          {...SKIP_TARGET}
          className="flex min-w-0 w-full flex-1 flex-col gap-4 px-4 pt-4 sm:px-6 lg:gap-5 lg:px-8 lg:pt-6 scroll-mt-16 outline-none"
        >
          {/* Mobile Spotlight Search Trigger */}
          <div className="lg:hidden">
            <SpotlightSearchTrigger
              section={section}
              onClick={() => setIsSpotlightOpen(true)}
            />
          </div>

          {/* Mobile Compact Summary & Share Strip */}
          <div className="velvet-surface flex min-w-0 items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 lg:hidden">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              {summary.map(({ label, value, isScore }) => (
                <span
                  key={label}
                  className="inline-flex min-w-0 items-baseline gap-1.5"
                >
                  <span className="text-ink-muted">{label}</span>
                  <span
                    className={`font-bold tabular-nums ${isScore ? 'text-gold' : 'text-ink'}`}
                  >
                    {value}
                  </span>
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void handleCopyPublicUrl()}
              aria-label={t.library.copyLinkAria}
              className={`inline-flex h-9 shrink-0 items-center justify-center rounded-xl border px-2.5 text-xs font-semibold leading-none whitespace-nowrap transition ${
                copiedProfileLink
                  ? 'border-status-completed/55 bg-status-completed-soft text-status-completed'
                  : 'border-line-strong bg-surface text-ink shadow-xs hover:border-accent-bright/70 hover:bg-elevated dark:bg-canvas'
              }`}
            >
              {copiedProfileLink ? t.library.copied : t.library.copyLink}
            </button>
          </div>

          <section className="min-w-0 space-y-4">
            {/* Mobile Horizontal Scrollable Status Strip with SlidingTabPill */}
            <div
              role="tablist"
              aria-label={t.library.statusSectionTitle}
              className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:hidden"
            >
              {statusTabs.map((tab) => {
                const isActive = !isFriendsView && statusFilter === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setIsFriendsView(false);
                      setStatusFilter(tab.value);
                    }}
                    className={`relative inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold leading-none whitespace-nowrap transition ${
                      isActive
                        ? 'text-accent-ink'
                        : 'border border-line-strong bg-surface text-ink-secondary shadow-xs hover:text-ink dark:border-line'
                    }`}
                  >
                    {isActive ? (
                      <SlidingTabPill
                        layoutId="library-mobile-status-pill"
                        className="absolute inset-0 rounded-xl bg-accent shadow-xs"
                      />
                    ) : null}
                    <span
                      className={`relative z-10 h-1.5 w-1.5 shrink-0 rounded-full ${
                        isActive
                          ? 'bg-accent-ink'
                          : STATUS_DOT_CLASSES[tab.value]
                      }`}
                    />
                    <span className="relative z-10">{tab.label}</span>
                    <span
                      className={`relative z-10 rounded-full px-1.5 py-0.5 text-xs tabular-nums ${
                        isActive
                          ? 'bg-black/20 text-accent-ink'
                          : 'bg-elevated text-ink-muted'
                      }`}
                    >
                      {statusCounts[tab.value]}
                    </span>
                  </button>
                );
              })}
            </div>

            {isFriendsView ? (
              <FriendsPanel
                friends={friends}
                onSearch={() => setIsSpotlightOpen(true)}
              />
            ) : (
              <>
                {/* Single Floating Toolbar above the Grid */}
                <div className="velvet-surface flex min-w-0 flex-col gap-3 rounded-2xl px-3.5 py-3 lg:flex-row lg:items-center lg:justify-between lg:px-4">
                  <div className="flex min-w-0 items-center justify-between gap-2 sm:gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <h1 className="truncate font-display text-base font-extrabold tracking-tight text-ink sm:text-lg">
                        {t.library.sectionTitle}
                      </h1>
                      <span className="inline-flex h-6 shrink-0 items-center rounded-lg border border-line bg-elevated/70 px-2 text-xs font-semibold tabular-nums text-ink-secondary">
                        {visibleEntries.length}
                      </span>
                    </div>

                    {isLoadingFilter ? (
                      <span
                        role="status"
                        aria-live="polite"
                        className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-accent/35 bg-accent-soft px-2.5 text-xs font-semibold leading-none whitespace-nowrap text-accent-bright"
                      >
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent-bright" />
                        {t.library.updating}
                      </span>
                    ) : statusCounts.all > 0 ? (
                      <ClearLibraryButton
                        section={section}
                        variant="toolbar"
                        total={statusCounts.all}
                        onClear={handleClearLibrary}
                      />
                    ) : null}
                  </div>

                  {/* Mobile: Local filter + Tactile Filters Bottom-Sheet trigger */}
                  <div className="flex min-w-0 items-center gap-2 lg:hidden">
                    <div className="relative min-w-0 flex-1">
                      <input
                        type="text"
                        inputMode="search"
                        enterKeyHint="search"
                        value={localQuery}
                        onChange={(event) => setLocalQuery(event.target.value)}
                        placeholder={t.library.filterPlaceholder}
                        aria-label={t.library.filterAria}
                        className={`h-10 w-full min-w-0 rounded-xl border border-line-strong bg-surface pl-3 text-xs text-ink shadow-xs placeholder:text-ink-muted transition focus:border-accent-bright focus:outline-none dark:bg-canvas ${
                          localQuery.length > 0 ? 'pr-8' : 'pr-3'
                        }`}
                      />
                      {localQuery.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setLocalQuery('')}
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

                    <button
                      type="button"
                      onClick={() => setIsMobileFilterSheetOpen(true)}
                      className={`inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold leading-none whitespace-nowrap transition ${
                        activeMobileFiltersCount > 0
                          ? 'border-accent/55 bg-accent-soft text-accent-bright'
                          : 'border-line-strong bg-surface text-ink shadow-xs hover:border-accent-bright/70 hover:bg-elevated dark:bg-canvas'
                      }`}
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 16 16"
                        fill="none"
                        className="h-3.5 w-3.5 shrink-0"
                      >
                        <path
                          d="M2.5 4h11M4.5 8h7M6.5 12h3"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                      <span>{t.library.filtersButton}</span>
                      {activeMobileFiltersCount > 0 ? (
                        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-accent-ink">
                          {activeMobileFiltersCount}
                        </span>
                      ) : null}
                    </button>
                  </div>

                  {/* Desktop: Single compact row with quick filter (/), sort & sliding view toggle */}
                  <div className="hidden min-w-0 items-center gap-2 lg:flex">
                    <div className="relative min-w-0 w-56">
                      <input
                        ref={localFilterInputRef}
                        type="text"
                        inputMode="search"
                        enterKeyHint="search"
                        value={localQuery}
                        onChange={(event) => setLocalQuery(event.target.value)}
                        placeholder={t.library.filterPlaceholder}
                        aria-label={t.library.filterAria}
                        className="h-9 w-full min-w-0 rounded-xl border border-line-strong bg-surface pl-3 pr-8 text-xs text-ink shadow-xs placeholder:text-ink-muted transition focus:border-accent-bright focus:outline-none dark:bg-canvas"
                      />
                      {localQuery.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setLocalQuery('')}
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
                      ) : (
                        <kbd
                          aria-hidden="true"
                          className="pointer-events-none absolute right-2 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-md border border-line bg-elevated text-xs font-semibold text-ink-muted"
                        >
                          /
                        </kbd>
                      )}
                    </div>

                    <div className="relative min-w-0 shrink-0">
                      <select
                        aria-label={t.library.sortAria}
                        value={sortOption}
                        onChange={(event) =>
                          setSortOption(event.target.value as SortOption)
                        }
                        className="h-9 w-auto appearance-none truncate rounded-xl border border-line-strong bg-surface pl-3 pr-8 text-xs font-medium text-ink shadow-xs transition hover:border-accent-bright/60 focus:border-accent-bright focus:outline-none dark:bg-canvas"
                      >
                        {sortOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <ToolbarSelectChevron />
                    </div>

                    <div
                      role="group"
                      aria-label={t.common.views.label}
                      className="inline-flex h-9 shrink-0 items-center rounded-xl border border-line-strong bg-surface p-0.5 text-xs font-semibold shadow-xs dark:bg-canvas"
                    >
                      {isBooksView ? (
                        <button
                          type="button"
                          aria-pressed={viewMode === 'shelf'}
                          onClick={() => handleViewModeChange('shelf')}
                          className={`relative inline-flex h-full shrink-0 items-center justify-center gap-1.5 rounded-[9px] px-2.5 leading-none whitespace-nowrap transition ${
                            viewMode === 'shelf'
                              ? 'text-ink'
                              : 'text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {viewMode === 'shelf' ? (
                            <SlidingTabPill
                              layoutId="library-viewmode-pill"
                              className="absolute inset-0 rounded-[9px] bg-subtle shadow-xs ring-1 ring-line-strong"
                            />
                          ) : null}
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 16 16"
                            fill="none"
                            className="relative z-10 h-3.5 w-3.5 shrink-0"
                          >
                            <path
                              d="M3 2.5v9M6 4v7.5M9 2.5v9M12.5 5v6.5M1.5 13.5h13"
                              stroke="currentColor"
                              strokeWidth="1.6"
                              strokeLinecap="round"
                            />
                          </svg>
                          <span className="relative z-10">
                            {t.common.views.shelf}
                          </span>
                        </button>
                      ) : null}
                      <button
                        type="button"
                        aria-pressed={viewMode === 'gallery'}
                        onClick={() => handleViewModeChange('gallery')}
                        className={`relative inline-flex h-full shrink-0 items-center justify-center gap-1.5 rounded-[9px] px-2.5 leading-none whitespace-nowrap transition ${
                          viewMode === 'gallery'
                            ? 'text-ink'
                            : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {viewMode === 'gallery' ? (
                          <SlidingTabPill
                            layoutId="library-viewmode-pill"
                            className="absolute inset-0 rounded-[9px] bg-subtle shadow-xs ring-1 ring-line-strong"
                          />
                        ) : null}
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 16 16"
                          fill="none"
                          className="relative z-10 h-3.5 w-3.5 shrink-0"
                        >
                          <rect
                            x="2"
                            y="2"
                            width="5"
                            height="5"
                            rx="1"
                            stroke="currentColor"
                            strokeWidth="1.4"
                          />
                          <rect
                            x="9"
                            y="2"
                            width="5"
                            height="5"
                            rx="1"
                            stroke="currentColor"
                            strokeWidth="1.4"
                          />
                          <rect
                            x="2"
                            y="9"
                            width="5"
                            height="5"
                            rx="1"
                            stroke="currentColor"
                            strokeWidth="1.4"
                          />
                          <rect
                            x="9"
                            y="9"
                            width="5"
                            height="5"
                            rx="1"
                            stroke="currentColor"
                            strokeWidth="1.4"
                          />
                        </svg>
                        <span className="relative z-10">
                          {t.common.views.gallery}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={viewMode === 'compact'}
                        onClick={() => handleViewModeChange('compact')}
                        className={`relative inline-flex h-full shrink-0 items-center justify-center gap-1.5 rounded-[9px] px-2.5 leading-none whitespace-nowrap transition ${
                          viewMode === 'compact'
                            ? 'text-ink'
                            : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {viewMode === 'compact' ? (
                          <SlidingTabPill
                            layoutId="library-viewmode-pill"
                            className="absolute inset-0 rounded-[9px] bg-subtle shadow-xs ring-1 ring-line-strong"
                          />
                        ) : null}
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 16 16"
                          fill="none"
                          className="relative z-10 h-3.5 w-3.5 shrink-0"
                        >
                          <path
                            d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                          />
                        </svg>
                        <span className="relative z-10">
                          {t.common.views.compact}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {(isLoadingFilter || isLoadingMore) &&
                visibleEntries.length === 0 ? (
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                    {Array.from({ length: 10 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="velvet-shimmer aspect-[2/3] rounded-2xl border border-line"
                      />
                    ))}
                  </div>
                ) : visibleEntries.length === 0 ? (
                  <div className="velvet-surface flex flex-col items-center justify-center rounded-3xl px-4 py-12 text-center sm:px-8 sm:py-14">
                    {!isSectionEmpty ? (
                      <EmptyStateArt variant="frame" className="h-24 w-24" />
                    ) : null}
                    <p className="mt-4 font-display text-xl font-bold text-ink sm:text-2xl">
                      {isSectionEmpty
                        ? section === 'entertainment'
                          ? t.library.empty.libraryTitle
                          : t[section].emptyTitle
                        : t.library.empty.filteredTitle}
                    </p>
                    <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-secondary">
                      {isSectionEmpty
                        ? section === 'entertainment'
                          ? t.library.empty.libraryHint
                          : t[section].emptyHint
                        : t.library.empty.filteredHint}
                    </p>

                    {!isSectionEmpty ? null : section === 'entertainment' ? (
                      <LibrarySuggestions
                        pool={recommendations}
                        setIndex={suggestionsSetIndex}
                        addingKeys={addingKeys}
                        onAdd={(item) => void handleAddMedia(item)}
                        onOpenDetails={setSuggestionDetails}
                      />
                    ) : (
                      <SectionSuggestions
                        key={section}
                        section={section}
                        pool={
                          section === 'games'
                            ? gameSuggestions
                            : bookSuggestions
                        }
                        setIndex={shelfSetIndex}
                        addingKeys={addingKeys}
                        openId={
                          openGame?.id ?? suggestedBook?.externalId ?? null
                        }
                        onAdd={(item) => void handleAddMedia(item)}
                        onOpen={(item) => {
                          if (item.type === 'game') {
                            setOpenGame(toGame(item));
                          } else {
                            setSuggestedBook(item);
                          }
                        }}
                      />
                    )}

                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsSpotlightOpen(true)}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-xs font-semibold text-accent-ink shadow-xs transition hover:bg-accent-hover"
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 20 20"
                          fill="none"
                          className="h-4 w-4 shrink-0"
                        >
                          <circle
                            cx="9"
                            cy="9"
                            r="5.5"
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
                        <span>{t.library.empty.ctaSearch}</span>
                      </button>

                      {hasAnyEntries &&
                      (statusFilter !== 'all' ||
                        typeFilter !== 'all' ||
                        localQuery.trim().length > 0) ? (
                        <button
                          type="button"
                          onClick={() => {
                            setStatusFilter('all');
                            setTypeFilter('all');
                            setLocalQuery('');
                          }}
                          className="inline-flex h-11 items-center justify-center rounded-xl border border-line-strong bg-surface px-4 text-xs font-semibold text-ink shadow-xs transition hover:border-accent-bright/60 hover:bg-elevated dark:bg-elevated dark:hover:bg-surface"
                        >
                          {t.library.filtersReset}
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div
                    className={
                      isLoadingFilter
                        ? 'opacity-60 transition-opacity duration-150'
                        : 'transition-opacity duration-150'
                    }
                  >
                    {viewMode === 'shelf' ? (
                      <LibraryBookshelf
                        entries={visibleEntries}
                        openId={openBookId}
                        onOpen={(entry) => setSelectedEntryId(entry.id)}
                        onAdd={() => setIsSpotlightOpen(true)}
                        hasMore={nextCursor !== null && !isLoadingMore}
                        onLoadMore={handleLoadMore}
                      />
                    ) : (
                      <VirtualizedMediaGrid
                        items={visibleEntries}
                        getItemKey={(entry) => entry.id}
                        viewMode={gridViewMode}
                        // One status alone needs no headings.
                        getGroup={
                          sortOption === 'status' && statusFilter === 'all'
                            ? getEntryStatus
                            : undefined
                        }
                        renderGroupHeading={(group) => {
                          const tab = statusTabs.find(
                            ({ value }) => value === group,
                          );
                          return tab ? (
                            <h2 className="flex items-center gap-2 pb-3 pt-2 font-display text-sm font-bold text-ink sm:text-base">
                              <span
                                aria-hidden="true"
                                className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT_CLASSES[tab.value]}`}
                              />
                              {tab.label}
                              <span
                                aria-hidden="true"
                                className="ml-1 h-px flex-1 bg-line"
                              />
                            </h2>
                          ) : null;
                        }}
                        hasNextPage={nextCursor !== null}
                        isFetchingNextPage={isLoadingMore}
                        onLoadMore={handleLoadMore}
                        renderItem={(entry) => (
                          <EntryCard
                            entry={entry}
                            variant={gridViewMode}
                            onUpdate={handleUpdateEntry}
                            onOpenDetail={(clicked) =>
                              setSelectedEntryId(clicked.id)
                            }
                            isCaseOut={
                              openGame?.id === entry.media.externalId ||
                              openFilm?.id === entry.media.id
                            }
                          />
                        )}
                      />
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        </main>
      </div>

      {/* Mobile Filters Bottom Sheet */}
      <AnimatePresence>
        {isMobileFilterSheetOpen ? (
          <motion.div
            key="mobile-filter-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={t.library.filtersSheetTitle}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setIsMobileFilterSheetOpen(false);
              }
            }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-md lg:hidden dark:bg-black/75"
          >
            <motion.div
              key="mobile-filter-sheet"
              ref={filterSheetRef}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={SPRING_MODAL}
              className="velvet-surface w-full max-w-lg space-y-5 rounded-t-3xl border-line-strong px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 text-ink shadow-2xl"
            >
              <div className="mx-auto h-1 w-10 rounded-full bg-line-strong" />

              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-base font-extrabold text-ink">
                  {t.library.filtersSheetTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsMobileFilterSheetOpen(false)}
                  aria-label={t.detailModal.close}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line-strong bg-surface text-ink shadow-xs transition hover:border-accent-bright/60 hover:bg-elevated dark:bg-elevated"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                    className="h-3.5 w-3.5"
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

              {/* Format selection */}
              {section === 'entertainment' ? (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-ink-muted">
                    {t.library.formatSectionTitle}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {typeFilters.map((format) => {
                      const isActive = typeFilter === format.value;
                      return (
                        <button
                          key={format.value}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => setTypeFilter(format.value)}
                          className={`flex h-10 items-center justify-between rounded-xl border px-3 text-xs font-semibold transition ${
                            isActive
                              ? 'border-accent bg-accent text-accent-ink'
                              : 'border-line-strong bg-surface text-ink shadow-xs dark:bg-canvas'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 truncate">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                isActive
                                  ? 'bg-accent-ink'
                                  : FORMAT_DOT_CLASSES[format.value]
                              }`}
                            />
                            <span className="truncate">{format.label}</span>
                          </span>
                          <span className="text-xs tabular-nums opacity-80">
                            {format.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Sort selection */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink-muted">
                  {t.library.sortAria}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {sortOptions.map((option) => {
                    const isActive = sortOption === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setSortOption(option.value)}
                        className={`inline-flex h-11 items-center justify-center rounded-xl border px-2 text-xs font-semibold leading-none transition ${
                          isActive
                            ? 'border-accent bg-accent text-accent-ink'
                            : 'border-line-strong bg-surface text-ink shadow-xs dark:bg-canvas'
                        }`}
                      >
                        <span className="truncate">{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* View Mode selection */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink-muted">
                  {t.common.views.label}
                </p>
                <div
                  className={`grid gap-2 ${isBooksView ? 'grid-cols-3' : 'grid-cols-2'}`}
                >
                  {isBooksView ? (
                    <button
                      type="button"
                      aria-pressed={viewMode === 'shelf'}
                      onClick={() => handleViewModeChange('shelf')}
                      className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition ${
                        viewMode === 'shelf'
                          ? 'border-accent bg-accent text-accent-ink'
                          : 'border-line-strong bg-canvas text-ink'
                      }`}
                    >
                      {t.common.views.shelf}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    aria-pressed={viewMode === 'gallery'}
                    onClick={() => handleViewModeChange('gallery')}
                    className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition ${
                      viewMode === 'gallery'
                        ? 'border-accent bg-accent text-accent-ink'
                        : 'border-line-strong bg-canvas text-ink'
                    }`}
                  >
                    {t.common.views.gallery}
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === 'compact'}
                    onClick={() => handleViewModeChange('compact')}
                    className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition ${
                      viewMode === 'compact'
                        ? 'border-accent bg-accent text-accent-ink'
                        : 'border-line-strong bg-canvas text-ink'
                    }`}
                  >
                    {t.common.views.compact}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('all');
                    setSortOption('status');
                    handleViewModeChange(isBooksView ? 'shelf' : 'gallery');
                  }}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-line-strong bg-surface text-xs font-semibold text-ink shadow-xs transition hover:border-accent-bright/60 hover:bg-elevated dark:bg-elevated"
                >
                  {t.library.filtersReset}
                </button>
                <button
                  type="button"
                  onClick={() => setIsMobileFilterSheetOpen(false)}
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-accent text-xs font-semibold text-accent-ink"
                >
                  {t.library.filtersApply}
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label={t.library.mobileNav.ariaLabel}
        className="velvet-glass fixed inset-x-0 bottom-0 z-30 border-t border-line pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 px-1">
          <button
            type="button"
            onClick={() => {
              setIsFriendsView(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`flex flex-col items-center justify-center gap-1 text-xs transition ${
              isFriendsView
                ? 'font-medium text-ink-secondary hover:text-ink'
                : 'font-semibold text-accent-bright'
            }`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              className="h-5 w-5"
            >
              <rect
                x="3"
                y="3"
                width="6"
                height="6"
                rx="1.5"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <rect
                x="11"
                y="3"
                width="6"
                height="6"
                rx="1.5"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <rect
                x="3"
                y="11"
                width="6"
                height="6"
                rx="1.5"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <rect
                x="11"
                y="11"
                width="6"
                height="6"
                rx="1.5"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
            <span className="leading-none">{t.library.mobileNav.library}</span>
          </button>

          <button
            type="button"
            onClick={handleFocusSearchMobile}
            className="flex flex-col items-center justify-center gap-1 text-xs font-medium text-ink-secondary transition hover:text-ink"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              className="h-5 w-5"
            >
              <circle
                cx="9"
                cy="9"
                r="5.5"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M13.5 13.5L17 17"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
            <span className="leading-none">{t.library.mobileNav.search}</span>
          </button>

          <button
            type="button"
            aria-pressed={isFriendsView}
            onClick={() => {
              setIsFriendsView(true);
              window.scrollTo({ top: 0 });
            }}
            className={`relative flex flex-col items-center justify-center gap-1 text-xs transition ${
              isFriendsView
                ? 'font-semibold text-accent-bright'
                : 'font-medium text-ink-secondary hover:text-ink'
            }`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              className="h-5 w-5"
            >
              <path
                d="M7.5 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 16.5c.6-2.7 2.7-4 5.5-4s4.9 1.3 5.5 4M13 3.8a2.8 2.8 0 0 1 0 5.4M15 12.8c1.6.6 2.6 1.8 3 3.7"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="leading-none">{t.friends.title}</span>
            {pendingFriendRequests > 0 ? (
              <span
                aria-label={`${pendingFriendRequests} ${t.friends.pendingAria}`}
                className="absolute left-1/2 top-1.5 ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-xs font-bold tabular-nums text-black"
              >
                {pendingFriendRequests}
              </span>
            ) : null}
          </button>

          <Link
            href={`/u/${profileUser.username}`}
            className="flex flex-col items-center justify-center gap-1 text-xs font-medium text-ink-secondary transition hover:text-ink"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              className="h-5 w-5"
            >
              <circle
                cx="10"
                cy="7"
                r="3.25"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M4 16.5c1.1-2.6 3.2-3.8 6-3.8s4.9 1.2 6 3.8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
            <span className="leading-none">{t.library.mobileNav.profile}</span>
          </Link>

          <button
            type="button"
            onClick={() => setIsProfileModalOpen(true)}
            className="flex flex-col items-center justify-center gap-1 text-xs font-medium text-ink-secondary transition hover:text-ink"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              className="h-5 w-5"
            >
              <path
                d="M3 6h7.5M15.5 6H17M3 14h1.5M9.5 14H17"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <circle
                cx="13"
                cy="6"
                r="2.5"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <circle
                cx="7"
                cy="14"
                r="2.5"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
            <span className="leading-none">{t.library.mobileNav.account}</span>
          </button>
        </div>
      </nav>

      {/* Global Spotlight Search Modal */}
      <MediaSearchBar
        hideTrigger
        section={section}
        onOpenGame={setOpenGame}
        isOpen={isSpotlightOpen}
        onOpenChange={setIsSpotlightOpen}
        existingMediaKeys={knownMediaKeys}
        addingKeys={addingKeys}
        onAddMedia={handleAddMedia}
        onRemoveMedia={handleRemoveMedia}
        onLibraryChange={handleLibraryChange}
        recommendations={
          section === 'entertainment' ? recommendations : shelfPools[section]
        }
      />

      <LandingDetailsDialog
        item={suggestionDetails}
        onClose={() => setSuggestionDetails(null)}
        onLibraryChange={handleLibraryChange}
      />

      {openBook ? (
        <LibraryBookStage
          key={openBook.id}
          entry={openBook}
          onClosed={() => setOpenBookId(null)}
          onSave={handleUpdateEntry}
          onDelete={handleDeleteEntry}
        />
      ) : null}

      {suggestedBook ? (
        <BookStage
          key={suggestedBook.externalId}
          book={suggestedBook}
          origin="cover"
          onClosed={() => setSuggestedBook(null)}
          left={<BookFactsPage book={suggestedBook} />}
          right={
            <PublicBookPage
              book={suggestedBook}
              related={shelfPools.books
                .filter((item) => item.externalId !== suggestedBook.externalId)
                .slice(0, 6)}
              onOpenRelated={setSuggestedBook}
              onLibraryChange={handleLibraryChange}
            />
          }
        />
      ) : null}

      {openGame ? (
        <GameStage
          key={openGame.id}
          game={openGame}
          onClosed={() => setOpenGame(null)}
          onLibraryChange={handleLibraryChange}
        />
      ) : null}

      {openFilm ? (
        <FilmStage
          key={openFilm.id}
          media={openFilm}
          onClosed={() => setOpenFilm(null)}
          onLibraryChange={handleLibraryChange}
        />
      ) : null}

      <EntryDetailModal
        entry={selectedEntry}
        onClose={() => setSelectedEntryId(null)}
        onSave={handleUpdateEntry}
        onDelete={handleDeleteEntry}
        onOpenStage={(entry) => {
          if (entry.media.type === 'game') {
            setOpenGame(toGame(entry.media));
          } else if (entry.media.type !== 'book') {
            setOpenFilm(entry.media);
          } else {
            setOpenBookId(entry.id);
          }
        }}
      />

      <ProfileSettingsModal
        isOpen={isProfileModalOpen}
        user={profileUser}
        hasPassword={hasPassword}
        onClose={() => setIsProfileModalOpen(false)}
        onUpdated={handleProfileUpdated}
      />

      {toastSuccess ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-4 right-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-status-completed/40 bg-surface/95 px-4 py-3 text-sm text-status-completed shadow-lg backdrop-blur sm:left-auto lg:bottom-5"
        >
          <span className="min-w-0 flex-1 break-words text-xs font-medium leading-relaxed">
            {toastSuccess}
          </span>
          <button
            type="button"
            onClick={() => setToastSuccess(null)}
            aria-label={t.common.closeNotification}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs text-ink-secondary hover:bg-elevated hover:text-ink"
          >
            ✕
          </button>
        </div>
      ) : null}

      {toastError ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-4 right-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-status-dropped/40 bg-surface/95 px-4 py-3 text-sm text-status-dropped shadow-lg backdrop-blur sm:left-auto lg:bottom-5"
        >
          <span className="min-w-0 flex-1 break-words text-xs font-medium leading-relaxed">
            {toastError}
          </span>
          <button
            type="button"
            onClick={() => setToastError(null)}
            aria-label={t.common.closeNotification}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs text-ink-secondary hover:bg-elevated hover:text-ink"
          >
            ✕
          </button>
        </div>
      ) : null}
    </div>
  );
}
