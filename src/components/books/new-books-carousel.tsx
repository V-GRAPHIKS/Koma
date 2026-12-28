'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import type { NewBook } from '@/lib/adapters/openlibrary.adapter';
import { BookCover } from './book-cover';
import { BOOK_FONT_VARIABLES } from './book-fonts';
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

function Arrow({
  direction,
  label,
  isDisabled,
  onClick,
}: {
  direction: 1 | -1;
  label: string;
  isDisabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      aria-label={label}
      className="book-display-arrow"
      data-direction={direction}
    >
      <svg aria-hidden="true" viewBox="0 0 20 36" fill="none" className="h-9 w-5">
        <path
          d={direction === 1 ? 'M3 3l14 15L3 33' : 'M17 3L3 18l14 15'}
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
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
  const listRef = useRef<HTMLUListElement | null>(null);
  const [edges, setEdges] = useState({ isStart: true, isEnd: false });

  const updateEdges = useCallback(() => {
    const list = listRef.current;
    if (!list) {
      return;
    }
    const isStart = list.scrollLeft <= 2;
    const isEnd = list.scrollLeft + list.clientWidth >= list.scrollWidth - 2;
    setEdges((previous) =>
      previous.isStart === isStart && previous.isEnd === isEnd
        ? previous
        : { isStart, isEnd },
    );
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list) {
      return;
    }
    const observer = new ResizeObserver(updateEdges);
    observer.observe(list);
    return () => observer.disconnect();
  }, [updateEdges]);

  function scrollPage(direction: 1 | -1) {
    const list = listRef.current;
    const step = list?.firstElementChild?.getBoundingClientRect().width;
    if (!list || !step) {
      return;
    }
    // Whole covers only, so the one cut at the edge comes next.
    const visible = Math.max(1, Math.floor(list.clientWidth / step));
    list.scrollBy({
      left: direction * visible * step,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
  }

  return (
    <section
      aria-label={t.books.newAria}
      className={`relative ${BOOK_FONT_VARIABLES}`}
    >
      <Arrow
        direction={-1}
        label={t.books.previousAria}
        isDisabled={edges.isStart}
        onClick={() => scrollPage(-1)}
      />
      <ul ref={listRef} onScroll={updateEdges} className="book-display-list">
        {books.map((book) => (
          <NewBookCover
            key={book.externalId}
            book={book}
            isOut={openId === book.externalId}
            onOpen={() => onOpen(book)}
          />
        ))}
      </ul>
      <Arrow
        direction={1}
        label={t.books.nextAria}
        isDisabled={edges.isEnd}
        onClick={() => scrollPage(1)}
      />
    </section>
  );
}
