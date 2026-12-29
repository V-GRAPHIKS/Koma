'use client';

import { isManga } from '@/lib/books/manga';
import type { ReactNode } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import { BookCover } from './book-cover';
import type { ShelfBook } from './spine-face';
import { useBookDetails } from './use-book-details';
import { useCoverPalette } from './use-cover-palette';

const GENRES_PT: Record<string, string> = {
  'Science fiction': 'Ficção científica',
  Fantasy: 'Fantasia',
  Horror: 'Terror',
  Mystery: 'Mistério',
  Thriller: 'Thriller',
  Romance: 'Romance',
  'Historical fiction': 'Ficção histórica',
  Comics: 'Banda desenhada',
  Manga: 'Mangá',
  Programming: 'Programação',
  Cooking: 'Culinária',
  Business: 'Negócios',
  Science: 'Ciência',
  Art: 'Arte',
  Travel: 'Viagens',
  Religion: 'Religião',
  "Children's books": 'Infantil',
  Poetry: 'Poesia',
  Biography: 'Biografia',
  Philosophy: 'Filosofia',
  Psychology: 'Psicologia',
  'Young adult': 'Jovem adulto',
  Classics: 'Clássicos',
  History: 'História',
  Fiction: 'Ficção',
};

/** Left page of an open book: what it is. */
export function BookFactsPage({
  book,
  action,
}: {
  book: ShelfBook;
  action?: ReactNode;
}) {
  const { t, locale } = useI18n();
  const { hasCover } = useCoverPalette(book.posterUrl, book.externalId);
  const { details, isLoading } = useBookDetails(book.externalId, book.source);
  const pages = book.totalEpisodes ?? details?.episodeCount ?? null;
  const genre = details?.genres[0];
  const votes = details?.voteCount ?? 0;
  const facts = [
    { label: t.books.published, value: book.releaseYear },
    { label: isManga(book) ? t.books.chapters : t.books.pages, value: pages },
    {
      label: t.books.genre,
      value: genre && locale === 'pt' ? (GENRES_PT[genre] ?? genre) : genre,
    },
  ].filter((fact) => fact.value);

  return (
    <div>
      <div className="flex items-end gap-5">
        <BookCover
          book={book}
          hasCover={hasCover}
          className="relative aspect-[2/3] w-[min(150px,34%)] shrink-0 rounded-xl shadow-2xl ring-1 ring-line-strong"
        />
        <div className="min-w-0 flex-1">
          <h2 className="text-balance break-words font-display text-2xl font-extrabold leading-tight tracking-tight text-ink xl:text-3xl">
            {book.title}
          </h2>
          {book.author ? (
            <p className="mt-2 text-base text-ink-secondary">{book.author}</p>
          ) : null}
          {action}
        </div>
      </div>

      {details?.score ? (
        <div className="book-score mt-5">
          <p className="font-display text-3xl font-extrabold leading-none tabular-nums">
            <span aria-hidden="true">★ </span>
            {details.score.toLocaleString(locale, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}
            <span className="text-base font-bold"> / 10</span>
          </p>
          <p className="text-sm font-semibold leading-snug">
            {t.books.readersScore}
            {votes > 0 ? (
              <span className="block text-xs font-medium">
                {votes.toLocaleString(locale)}{' '}
                {votes === 1 ? t.books.vote : t.books.votes}
              </span>
            ) : null}
          </p>
        </div>
      ) : null}

      {facts.length > 0 ? (
        <dl className="my-5 flex flex-wrap justify-between gap-x-5 gap-y-3 rounded-2xl border border-line bg-elevated/60 px-4 py-3">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt className="text-xs capitalize text-ink-muted">
                {fact.label}
              </dt>
              <dd className="text-sm font-semibold text-ink">{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <h3 className="mb-2 text-sm font-semibold text-ink-muted">
        {t.books.summary}
      </h3>
      <p className="whitespace-pre-line break-words text-base leading-relaxed text-ink-secondary">
        {isLoading
          ? t.books.summaryLoading
          : (details?.overview ?? t.books.noSummary)}
      </p>
      {details?.overview && locale === 'pt' ? (
        <p className="mt-3 text-xs text-ink-muted">{t.books.englishSummary}</p>
      ) : null}
    </div>
  );
}
