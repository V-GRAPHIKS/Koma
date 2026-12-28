'use client';

import Image from 'next/image';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { HeroStage, type HeroSlide } from '@/components/home/hero-stage';
import { HowItWorks } from '@/components/home/how-it-works';
import { LandingLibraryButton } from '@/components/home/landing-library-button';
import { LandingSearch } from '@/components/home/landing-search';
import { useI18n } from '@/components/providers/preferences-provider';
import { SiteFooter } from '@/components/shared/site-footer';
import { SiteHeader } from '@/components/shared/site-header';
import type { BookBanner } from '@/lib/books/banner-books';
import { BOOKS_IN_LIBRARY } from '@/lib/books/library-support';
import type { NewBook } from '@/lib/adapters/openlibrary.adapter';
import type { UnifiedMediaItem } from '@/types/media';
import { BookCover } from './book-cover';
import { BookFactsPage } from './book-facts-page';
import { BookStage, useCloseBook, type BookOrigin } from './book-stage';
import { FeaturedBookshelf } from './bookshelf';
import { NewBooksCarousel } from './new-books-carousel';
import { getBookVariables } from './spine-face';
import { useCoverPalette } from './use-cover-palette';

const RELATED_COUNT = 3;

interface OpenedBook {
  book: UnifiedMediaItem;
  origin: BookOrigin;
}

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

/** Right page for visitors: save the book, or go on to another one. */
function PublicBookPage({
  book,
  related,
  onOpenRelated,
}: {
  book: UnifiedMediaItem;
  related: readonly UnifiedMediaItem[];
  onOpenRelated: (book: UnifiedMediaItem) => void;
}) {
  const { t } = useI18n();
  const closeBook = useCloseBook();

  return (
    <div className="space-y-7">
      <div>
        <h2 className="font-display text-xl font-extrabold tracking-tight">
          {t.books.wantTitle}
        </h2>
        <p className="mb-4 mt-2 text-sm leading-relaxed text-ink-secondary">
          {BOOKS_IN_LIBRARY ? t.books.wantHint : t.books.soonHint}
        </p>
        {BOOKS_IN_LIBRARY ? <LandingLibraryButton item={book} /> : null}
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
                onOpen={() => void closeBook(() => onOpenRelated(other))}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Books only have a cover: it stands in front of its own colours. */
function renderBookBackdrop({ posterUrl }: HeroSlide): ReactNode {
  if (!posterUrl) {
    return null;
  }
  return (
    <>
      <Image
        src={posterUrl}
        alt=""
        fill
        sizes="320px"
        className="scale-125 object-cover opacity-55 blur-3xl"
      />
      <span className="book-hero">
        <Image
          src={posterUrl}
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 400px, 240px"
          className="object-cover"
        />
      </span>
    </>
  );
}

/** The covers of the banner on a small shelf. */
function ShelfDemo({ banners }: { banners: readonly BookBanner[] }) {
  return (
    <div aria-hidden="true" className="book-demo-shelf">
      {banners.slice(0, 6).map((book) => (
        <span key={book.id}>
          {book.coverUrl ? (
            <Image
              src={book.coverUrl}
              alt=""
              fill
              sizes="96px"
              className="object-cover"
            />
          ) : null}
        </span>
      ))}
    </div>
  );
}

export function BooksView({
  banners,
  newBooks,
  featuredBooks,
  heroCtaSlot,
  headerNavSlot,
}: {
  banners: BookBanner[];
  newBooks: NewBook[];
  featuredBooks: UnifiedMediaItem[];
  heroCtaSlot: ReactNode;
  headerNavSlot: ReactNode;
}) {
  const { locale, t } = useI18n();
  const [opened, setOpened] = useState<OpenedBook | null>(null);
  const close = useCallback(() => setOpened(null), []);

  const slides = useMemo(
    () =>
      banners.map((book): HeroSlide => ({
        id: book.id,
        backdropId: 'dune',
        visualKey: 'dune-2',
        title: book.title[locale],
        meta: `${book.author} · ${book.year}`,
        dotClass: 'bg-format-book',
        score: book.score?.toFixed(1) ?? null,
        synopsis: book.summary[locale],
        posterUrl: book.coverUrl,
        backdropUrl: null,
      })),
    [banners, locale],
  );
  const getDemoTitle = (id: string) => {
    const book = banners.find((candidate) => candidate.id === id);
    return {
      title: book?.title[locale] ?? '',
      year: book?.year ?? 0,
      posterUrl: book?.coverUrl,
    };
  };

  // A new release already has its cover above the shelf.
  const newIds = new Set(newBooks.map((book) => book.externalId));
  const shelfBooks = featuredBooks.filter(
    (book) => !newIds.has(book.externalId),
  );

  const siblings: readonly UnifiedMediaItem[] =
    opened?.origin === 'cover' ? newBooks : shelfBooks;
  const openedIndex = siblings.findIndex(
    (book) => book.externalId === opened?.book.externalId,
  );
  const related = Array.from(
    { length: Math.min(RELATED_COUNT, Math.max(0, siblings.length - 1)) },
    (_, offset) => siblings[(openedIndex + offset + 1) % siblings.length],
  );

  return (
    <div className="relative flex min-h-screen w-full min-w-0 flex-1 flex-col overflow-x-clip bg-canvas text-ink">
      <SiteHeader
        section="books"
        search={
          <LandingSearch
            section="books"
            recommendations={[...newBooks, ...shelfBooks]}
          />
        }
        navSlot={headerNavSlot}
      />

      <main className="min-w-0 flex-1">
        <HeroStage
          slides={slides}
          storageKey="koma-books-hero-batch-idx"
          copy={t.books.hero}
          ctaSlot={heroCtaSlot}
          renderBackdrop={renderBookBackdrop}
        />
        <div className="mx-auto w-full max-w-[1800px] px-2.5 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10">
          {newBooks.length > 0 ? (
            <div className="mb-6 sm:mb-10">
              <div className="px-1.5 sm:px-16">
                <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {t.books.newTitle}
                </h2>
                <p className="mt-1.5 text-sm text-ink-secondary">
                  {t.books.newSubtitle}
                </p>
              </div>
              <NewBooksCarousel
                books={newBooks}
                openId={
                  opened?.origin === 'cover' ? opened.book.externalId : null
                }
                onOpen={(book) => setOpened({ book, origin: 'cover' })}
              />
            </div>
          ) : null}

          {shelfBooks.length > 0 ? (
            <div className="sm:px-16">
              <div className="mb-5 px-1.5 sm:px-0">
                <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {t.books.title}
                </h2>
                <p className="mt-1.5 text-sm text-ink-secondary">
                  {t.books.subtitle}
                </p>
              </div>
              <FeaturedBookshelf
                books={shelfBooks}
                openId={
                  opened?.origin === 'spine' ? opened.book.externalId : null
                }
                onOpen={(book) => setOpened({ book, origin: 'spine' })}
              />
            </div>
          ) : null}

          {newBooks.length === 0 && shelfBooks.length === 0 ? (
            <div className="velvet-surface mx-auto max-w-xl rounded-3xl px-6 py-14 text-center">
              <h2 className="font-display text-xl font-extrabold">
                {t.books.unavailableTitle}
              </h2>
              <p className="mt-2 text-sm text-ink-secondary">
                {t.books.unavailableHint}
              </p>
            </div>
          ) : null}
        </div>
        <HowItWorks
          section="books"
          subtitle={t.books.howItWorks.subtitle}
          items={t.books.howItWorks.items}
          canSave={BOOKS_IN_LIBRARY}
          fourthDemo={<ShelfDemo banners={banners} />}
          examples={{
            query: 'Dune',
            search: getDemoTitle('893414'),
            progress: getDemoTitle('27482'),
            chat: {
              message: t.books.howItWorks.chatMessage,
              reply: t.books.howItWorks.chatReply,
            },
          }}
        />
      </main>

      <SiteFooter />

      {opened ? (
        <BookStage
          key={`${opened.origin}:${opened.book.externalId}`}
          book={opened.book}
          origin={opened.origin}
          onClosed={close}
          left={<BookFactsPage book={opened.book} />}
          right={
            <PublicBookPage
              book={opened.book}
              related={related}
              onOpenRelated={(book) =>
                setOpened({ book, origin: opened.origin })
              }
            />
          }
        />
      ) : null}
    </div>
  );
}
