'use client';

import { useI18n } from '@/components/providers/preferences-provider';
import type { NewBook } from '@/lib/adapters/openlibrary.adapter';
import { BookCover } from './book-cover';
import { DisplayCarousel } from './display-carousel';
import { getBookVariables } from './spine-face';
import { useCoverPalette } from './use-cover-palette';
import './books.css';

function NewBookCover({
  book,
  isOut,
  onOpen,
}: {
  book: NewBook;
  isOut: boolean;
  onOpen: () => void;
}) {
  const { t, intlLocale } = useI18n();
  const { palette, hasCover } = useCoverPalette(
    book.posterUrl,
    book.externalId,
  );
  const date = new Intl.DateTimeFormat(intlLocale, {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(book.releasedOn));

  return (
    <li className="book-display">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${t.books.openAriaPrefix} ${book.title}, ${book.author ?? ''}. ${t.books.releasedOn} ${date}`}
        className="book-display-button"
        style={getBookVariables(book, palette, hasCover)}
      >
        <span aria-hidden="true" className="book-display-light" />
        <span
          data-cover={book.externalId}
          data-out={isOut || undefined}
          className="book-display-lift"
        >
          <BookCover
            book={book}
            hasCover={hasCover}
            className="relative h-full w-full rounded-[4px]"
          />
        </span>
        <span aria-hidden="true" className="book-display-caption">
          <strong className="block truncate text-sm font-semibold text-ink">
            {book.title}
          </strong>
          <span className="block truncate text-xs text-ink-secondary">
            {t.books.releasedOn} {date}
          </span>
        </span>
      </button>
    </li>
  );
}

/** Covers of the latest releases. A cover under the cursor rises into light. */
export function NewBooksCarousel({
  books,
  openId,
  onOpen,
}: {
  books: readonly NewBook[];
  openId: string | null;
  onOpen: (book: NewBook) => void;
}) {
  const { t } = useI18n();

  return (
    <DisplayCarousel
      label={t.books.newAria}
      previousLabel={t.books.previousAria}
      nextLabel={t.books.nextAria}
    >
      {books.map((book) => (
        <NewBookCover
          key={book.externalId}
          book={book}
          isOut={openId === book.externalId}
          onOpen={() => onOpen(book)}
        />
      ))}
    </DisplayCarousel>
  );
}
