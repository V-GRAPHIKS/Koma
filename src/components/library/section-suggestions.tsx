import { Suspense, use, type ReactNode } from 'react';
import { BookCover } from '@/components/books/book-cover';
import { BOOK_FONT_VARIABLES } from '@/components/books/book-fonts';
import { getBookVariables } from '@/components/books/spine-face';
import { useCoverPalette } from '@/components/books/use-cover-palette';
import {
  GameCaseFront,
  GameCaseSpine,
} from '@/components/games/game-case-front';
import { pickRotationSet } from '@/components/home/use-reload-rotation';
import { useI18n } from '@/components/providers/preferences-provider';
import { useLocalizedTitles } from '@/components/shared/use-localized-titles';
import { isManga } from '@/lib/books/manga';
import { toGame } from '@/lib/games/media-item';
import type { SiteSection, UnifiedMediaItem } from '@/types/media';
import { buildMediaKey } from './media-search-bar';
import '@/components/books/books.css';
import './suggestions.css';

/** Fills whole rows of two, three or six. */
const SET_SIZE = 6;
/** Another set shows each time the page loads. */
export const SHELF_SUGGESTION_SETS = 4;
/** Degrees each one is turned at rest. The same angle is in the style sheet. */
const REST_TILT = 16;

type ShelfSection = Exclude<SiteSection, 'entertainment'>;

function StandingBook({ book }: { book: UnifiedMediaItem }) {
  const { palette, hasCover } = useCoverPalette(
    book.posterUrl,
    book.externalId,
  );
  return (
    <span
      className="game-case-model suggestion-book"
      style={getBookVariables(book, palette, hasCover)}
    >
      <BookCover
        book={book}
        hasCover={hasCover}
        className="suggestion-book-front"
      />
      <span aria-hidden="true" className="suggestion-book-spine">
        <span>{book.title}</span>
      </span>
    </span>
  );
}

function StandingCase({ item }: { item: UnifiedMediaItem }) {
  const game = toGame(item);
  return game ? (
    <span className="game-case-model">
      <GameCaseFront game={game} />
      <GameCaseSpine game={game} />
    </span>
  ) : null;
}

function ShelfFrame({
  section,
  isBusy = false,
  children,
}: {
  section: ShelfSection;
  isBusy?: boolean;
  children: ReactNode;
}) {
  return (
    <ul
      aria-busy={isBusy}
      data-section={section}
      className={`suggestion-shelf mt-8 ${BOOK_FONT_VARIABLES}`}
    >
      {children}
    </ul>
  );
}

function ShelfSkeleton({ section }: { section: ShelfSection }) {
  return (
    <ShelfFrame section={section} isBusy>
      {Array.from({ length: SET_SIZE }, (_, index) => (
        <li key={index} aria-hidden="true" className="suggestion-item">
          <div className="suggestion-stand">
            <div className="velvet-shimmer aspect-[2/3] w-full max-w-[132px] rounded" />
          </div>
          <div className="suggestion-plank" />
          <div className="suggestion-details">
            <div className="velvet-shimmer h-9 rounded-md" />
            <div className="velvet-shimmer h-11 rounded-xl" />
          </div>
        </li>
      ))}
    </ShelfFrame>
  );
}

interface SectionSuggestionsProps {
  section: ShelfSection;
  /** Still loading when the page opens, so that it never waits for them. */
  pool: Promise<UnifiedMediaItem[]>;
  /** Null until the set for this page load is known. */
  setIndex: number | null;
  addingKeys: ReadonlySet<string>;
  /** The one open in 3D, whose place stays empty. */
  openId: string | null;
  onAdd: (item: UnifiedMediaItem) => void;
  onOpen: (item: UnifiedMediaItem) => void;
}

function SuggestionShelf({
  section,
  pool,
  setIndex,
  addingKeys,
  openId,
  onAdd,
  onOpen,
}: SectionSuggestionsProps) {
  const { t } = useI18n();
  const items = useLocalizedTitles(use(pool));

  if (items.length === 0) {
    return null;
  }
  if (setIndex === null) {
    return <ShelfSkeleton section={section} />;
  }

  return (
    <ShelfFrame section={section}>
      {pickRotationSet(items, setIndex, SET_SIZE).map((item) => {
        const key = buildMediaKey(item.source, item.externalId, item.type);
        const isAdding = addingKeys.has(key);
        const format = isManga(item)
          ? t.common.formats.manga
          : t.common.formats[item.type];
        return (
          <li key={key} className="suggestion-item">
            <div className="suggestion-stand">
              <button
                type="button"
                onClick={() => onOpen(item)}
                aria-haspopup="dialog"
                aria-label={`${t.games.openAriaPrefix} ${item.title}`}
                className="suggestion-open"
              >
                <span
                  data-cover={item.externalId}
                  data-tilt={REST_TILT}
                  data-out={openId === item.externalId || undefined}
                  className="suggestion-lift"
                >
                  {section === 'games' ? (
                    <StandingCase item={item} />
                  ) : (
                    <StandingBook book={item} />
                  )}
                </span>
              </button>
            </div>
            <div aria-hidden="true" className="suggestion-plank" />
            <div className="suggestion-details">
              <div className="min-w-0 flex-1 text-left">
                <p className="truncate text-sm font-semibold text-ink">
                  {item.title}
                </p>
                <p className="truncate text-xs text-ink-muted">
                  {format}
                  {item.releaseYear ? ` · ${item.releaseYear}` : ''}
                </p>
              </div>
              <button
                type="button"
                disabled={isAdding}
                onClick={() => onAdd(item)}
                aria-label={`${t.library.search.add}: ${item.title}`}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-line-strong bg-elevated text-sm font-semibold text-ink transition not-disabled:hover:border-accent-bright not-disabled:hover:bg-accent disabled:cursor-wait disabled:opacity-60"
              >
                {isAdding ? t.library.search.saving : t.library.search.add}
              </button>
            </div>
          </li>
        );
      })}
    </ShelfFrame>
  );
}

/** Popular books or games to start an empty section with one click. */
export function SectionSuggestions(props: SectionSuggestionsProps) {
  return (
    <Suspense fallback={<ShelfSkeleton section={props.section} />}>
      <SuggestionShelf {...props} />
    </Suspense>
  );
}
