'use client';

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import {
  getSpineSize,
  packFullShelves,
  type SpineSize,
} from '@/lib/books/spine-layout';
import type { EntryStatus, UserEntryDTO } from '@/types/media';
import { BOOK_FONT_VARIABLES } from './book-fonts';
import {
  getBookVariables,
  SpineFace,
  toSpineBook,
  type ShelfBook,
} from './spine-face';
import { useCoverPalette } from './use-cover-palette';
import './books.css';

const STATUS_ORDER: readonly EntryStatus[] = [
  'watching',
  'completed',
  'planned',
  'dropped',
];
const STATUS_TAG_CLASSES: Record<EntryStatus, string> = {
  watching: 'border-status-watching/40 bg-status-watching-soft text-status-watching',
  completed:
    'border-status-completed/40 bg-status-completed-soft text-status-completed',
  planned: 'border-status-planned/40 bg-status-planned-soft text-status-planned',
  dropped:
    'border-status-abandoned/40 bg-status-abandoned-soft text-status-abandoned',
};
const GROUP_GAP = 34;
const ADD_SLOT_WIDTH = 76;
const TAG_WIDTH = 140;

interface ShelfMetrics {
  /** Space for books, without the shelf's own padding. */
  width: number;
  viewport: number;
}

function useShelfMetrics() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [metrics, setMetrics] = useState<ShelfMetrics | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const measure = () => {
      const viewport = window.innerWidth;
      const padding = viewport <= 700 ? 26 : 46;
      const width = Math.floor(element.clientWidth - padding);
      setMetrics((previous) =>
        previous?.width === width && previous.viewport === viewport
          ? previous
          : { width, viewport },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return { ref, metrics };
}

function moveBetweenSpines(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
    return;
  }
  const spines = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>('.book-spine'),
  );
  const index = spines.indexOf(document.activeElement as HTMLElement);
  const next = spines[index + (event.key === 'ArrowRight' ? 1 : -1)];
  if (index >= 0 && next) {
    event.preventDefault();
    next.focus();
  }
}

function Spine({
  book,
  size,
  marginLeft = 0,
  isOut,
  statusLabel,
  readPercent = null,
  isFavorite = false,
  onOpen,
}: {
  book: ShelfBook;
  size: SpineSize;
  marginLeft?: number;
  /** Its book is open, so its place on the shelf stays empty. */
  isOut: boolean;
  statusLabel?: string;
  /** Length of the ribbon of a book being read. */
  readPercent?: number | null;
  isFavorite?: boolean;
  onOpen: () => void;
}) {
  const { palette, hasCover } = useCoverPalette(
    book.posterUrl,
    book.externalId,
  );

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={[book.title, book.author, statusLabel]
        .filter(Boolean)
        .join(', ')}
      data-book={book.externalId}
      data-out={isOut || undefined}
      className="book-spine"
      style={{ ...getBookVariables(book, palette, hasCover), ...size, marginLeft }}
    >
      <span className="book-spine-lift">
        <SpineFace
          book={book}
          size={size}
          hasRibbon={readPercent !== null}
          hasStar={isFavorite}
        />
        {readPercent !== null ? (
          <span
            className="book-ribbon"
            style={{ height: `calc(6px + ${readPercent * 0.96}%)` }}
          />
        ) : null}
        {isFavorite ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            fill="currentColor"
            className="book-spine-star"
          >
            <path d="M8 1.2l2.1 4.3 4.7.7-3.4 3.3.8 4.7L8 12l-4.2 2.2.8-4.7L1.2 6.2l4.7-.7z" />
          </svg>
        ) : null}
      </span>
      <span className="book-tip" aria-hidden="true">
        <strong>{book.title}</strong>
        {[book.author, statusLabel].filter(Boolean).join(' · ')}
      </span>
    </button>
  );
}

function Shelf({
  children,
  plank,
  minHeight,
}: {
  children: ReactNode;
  plank?: ReactNode;
  minHeight?: number;
}) {
  return (
    <div className="book-shelf">
      <div className="book-shelf-back" style={{ minHeight }}>
        {children}
      </div>
      <div className="book-shelf-floor" />
      <div className={plank ? 'book-shelf-plank h-[42px]' : 'book-shelf-plank'}>
        {plank}
      </div>
    </div>
  );
}

function ShelfSkeleton({ shelves }: { shelves: number }) {
  return Array.from({ length: shelves }, (_, index) => (
    <div
      key={index}
      className="velvet-shimmer book-shelf h-[330px] rounded-2xl xl:h-[430px]"
    />
  ));
}

/** Public shelves: always full from end to end, with nothing to add. */
export function FeaturedBookshelf<T extends ShelfBook>({
  books,
  openId,
  onOpen,
}: {
  books: readonly T[];
  openId: string | null;
  onOpen: (item: T) => void;
}) {
  const { t } = useI18n();
  const { ref, metrics } = useShelfMetrics();
  const isWide = (metrics?.viewport ?? 1280) >= 1000;
  const rows = metrics
    ? packFullShelves(
        books,
        (book) => getSpineSize(toSpineBook(book), metrics.viewport).width,
        metrics.width,
        isWide ? 2 : 3,
      )
    : null;

  return (
    <div
      ref={ref}
      role="group"
      aria-label={t.books.shelfAria}
      aria-busy={rows === null}
      onKeyDown={moveBetweenSpines}
      className={`book-case ${BOOK_FONT_VARIABLES}`}
    >
      {rows && metrics ? (
        rows.map((row, index) => (
          <Shelf key={index}>
            {row.map(({ item, width }) => (
              <Spine
                key={item.externalId}
                book={item}
                size={{
                  width,
                  height: getSpineSize(toSpineBook(item), metrics.viewport)
                    .height,
                }}
                isOut={openId === item.externalId}
                onOpen={() => onOpen(item)}
              />
            ))}
          </Shelf>
        ))
      ) : (
        <ShelfSkeleton shelves={2} />
      )}
    </div>
  );
}

interface LibraryRow {
  spines: { entry: UserEntryDTO; size: SpineSize; marginLeft: number }[];
  tags: { status: EntryStatus; left: number }[];
  width: number;
}

function buildLibraryRows(
  entries: readonly UserEntryDTO[],
  { width, viewport }: ShelfMetrics,
): LibraryRow[] {
  const sorted = STATUS_ORDER.flatMap((status) =>
    entries.filter((entry) => entry.status === status),
  );
  const rows: LibraryRow[] = [{ spines: [], tags: [], width: 0 }];

  sorted.forEach((entry, index) => {
    const size = getSpineSize(toSpineBook(entry.media), viewport);
    const startsGroup = index === 0 || sorted[index - 1].status !== entry.status;
    let row = rows[rows.length - 1];
    let gap = startsGroup && row.width > 0 ? GROUP_GAP : 0;
    const needed = Math.max(size.width, gap > 0 ? TAG_WIDTH : 0);
    if (row.width > 0 && row.width + gap + needed > width) {
      row = { spines: [], tags: [], width: 0 };
      rows.push(row);
      gap = 0;
    }
    if (startsGroup || row.width === 0) {
      row.tags.push({ status: entry.status, left: row.width + gap });
    }
    row.spines.push({ entry, size, marginLeft: gap });
    row.width += gap + size.width;
  });

  return rows;
}

/** The user's own shelves: another one appears when the last is full. */
export function LibraryBookshelf({
  entries,
  openId,
  onOpen,
  onAdd,
  hasMore,
  onLoadMore,
}: {
  entries: readonly UserEntryDTO[];
  openId: string | null;
  onOpen: (entry: UserEntryDTO) => void;
  onAdd: () => void;
  hasMore: boolean;
  onLoadMore: () => void;
}) {
  const { t } = useI18n();
  const { ref, metrics } = useShelfMetrics();
  const statusLabels: Record<EntryStatus, string> = {
    watching: t.common.statuses.reading,
    completed: t.common.statuses.completed,
    planned: t.common.statuses.planned,
    dropped: t.common.statuses.dropped,
  };
  const tagLabels: Record<EntryStatus, string> = {
    watching: t.common.statuses.reading,
    completed: t.common.statuses.completedPlural,
    planned: t.common.statuses.plannedPlural,
    dropped: t.common.statuses.droppedPlural,
  };

  const endRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const end = endRef.current;
    if (!hasMore || !end) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          onLoadMore();
        }
      },
      { rootMargin: '600px' },
    );
    observer.observe(end);
    return () => observer.disconnect();
    // A new page of books moves the end, so it is watched again.
  }, [entries.length, hasMore, onLoadMore]);

  const rows = metrics ? buildLibraryRows(entries, metrics) : null;
  if (
    rows &&
    metrics &&
    rows[rows.length - 1].width + ADD_SLOT_WIDTH > metrics.width
  ) {
    rows.push({ spines: [], tags: [], width: 0 });
  }
  const scale = !metrics
    ? 1
    : metrics.viewport > 1200
      ? 1.22
      : metrics.viewport < 560
        ? 0.84
        : 1;

  return (
    <div
      ref={ref}
      role="group"
      aria-label={t.books.shelfAria}
      aria-busy={rows === null}
      onKeyDown={moveBetweenSpines}
      className={`book-case ${BOOK_FONT_VARIABLES}`}
    >
      {rows && metrics ? (
        rows.map((row, index) => (
          <Shelf
            key={index}
            minHeight={296 * scale + 46}
            plank={
              <>
                {row.tags.map((tag) => (
                  <span
                    key={tag.status}
                    className={`absolute top-1.5 inline-flex h-[26px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold ${STATUS_TAG_CLASSES[tag.status]}`}
                    style={{
                      left: Math.min(
                        tag.left + 12,
                        metrics.width - TAG_WIDTH + 24,
                      ),
                    }}
                  >
                    <span className="h-2 w-2 rounded-full bg-current" />
                    {tagLabels[tag.status]}
                  </span>
                ))}
              </>
            }
          >
            {row.spines.map(({ entry, size, marginLeft }) => (
              <Spine
                key={entry.id}
                book={entry.media}
                size={size}
                marginLeft={marginLeft}
                isOut={openId === entry.id}
                statusLabel={statusLabels[entry.status]}
                readPercent={
                  entry.status === 'watching'
                    ? Math.min(
                        100,
                        (entry.progress / (entry.media.totalEpisodes ?? 300)) *
                          100,
                      )
                    : null
                }
                isFavorite={entry.isFavorite}
                onOpen={() => onOpen(entry)}
              />
            ))}
            {index === rows.length - 1 ? (
              <button
                type="button"
                onClick={onAdd}
                aria-label={t.books.addToShelf}
                title={t.books.addToShelf}
                className="book-add-slot"
              >
                +
              </button>
            ) : null}
          </Shelf>
        ))
      ) : (
        <ShelfSkeleton shelves={1} />
      )}
      <div ref={endRef} aria-hidden="true" />
    </div>
  );
}
