'use client';

import {
  LandingLibraryButton,
  type LibraryChangeHandler,
} from '@/components/home/landing-library-button';
import { useI18n } from '@/components/providers/preferences-provider';
import { BOOKS_IN_LIBRARY } from '@/lib/books/library-support';
import { isManga } from '@/lib/books/manga';
import type { UnifiedMediaItem } from '@/types/media';
import { BookCover } from './book-cover';
import { useCloseBook } from './book-stage';
import { getBookVariables } from './spine-face';
import { useCoverPalette } from './use-cover-palette';

function RelatedBook({
  book,
  onOpen,
}: {
  book: UnifiedMediaItem;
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
      style={getBookVariables(book, palette, hasCover)}
      className="group min-w-0 rounded-lg text-left text-xs leading-snug text-ink-secondary transition hover:text-ink focus-visible:outline-2 focus-visible:outline-accent-bright"
    >
      <BookCover
        book={book}
        hasCover={hasCover}
        className="relative mb-2 aspect-[2/3] w-full rounded-[4px] transition-transform group-hover:-translate-y-1"
      />
      <span className="line-clamp-2 break-words">{book.title}</span>
    </button>
  );
}

/** Right page of a book not saved yet: save it, or go on to another one. */
export function PublicBookPage({
  book,
  related = [],
  onOpenRelated,
  onLibraryChange,
}: {
  book: UnifiedMediaItem;
  related?: readonly UnifiedMediaItem[];
  onOpenRelated?: (book: UnifiedMediaItem) => void;
  /** For the library page, which updates in place instead of reloading. */
  onLibraryChange?: LibraryChangeHandler;
}) {
  const { t } = useI18n();
  const closeBook = useCloseBook();
  const manga = isManga(book);

  return (
    <div className="space-y-7">
      <div>
        <h2 className="font-display text-xl font-extrabold tracking-tight">
          {manga ? t.books.wantMangaTitle : t.books.wantTitle}
        </h2>
        <p className="mb-4 mt-2 text-sm leading-relaxed text-ink-secondary">
          {!BOOKS_IN_LIBRARY
            ? t.books.soonHint
            : manga
              ? t.books.wantMangaHint
              : t.books.wantHint}
        </p>
        {BOOKS_IN_LIBRARY ? (
          <LandingLibraryButton item={book} onChange={onLibraryChange} />
        ) : null}
      </div>
      {related.length > 0 ? (
        <div>
          <h3 className="mb-3 text-sm font-semibold text-ink-muted">
            {t.books.related}
          </h3>
          <div className="grid grid-cols-3 items-start gap-3">
            {related.map((other) => (
              <RelatedBook
                key={other.externalId}
                book={other}
                onOpen={() => void closeBook(() => onOpenRelated?.(other))}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
