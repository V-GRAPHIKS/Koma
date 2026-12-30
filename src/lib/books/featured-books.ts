import { cacheLife } from 'next/cache';
import {
  fetchBooksBySubject,
  fetchNewBooks,
  fetchTrendingBooks,
  type NewBook,
} from '@/lib/adapters/openlibrary.adapter';
import { withTitles } from '@/lib/media/titles.service';
import type { UnifiedMediaItem } from '@/types/media';

const TRENDING_FETCH_LIMIT = 100;
const MAX_FEATURED = 60;
const BOOKS_PER_SUBJECT = 10;
const SHELF_SUBJECTS = [
  'manga',
  'computer programming',
  'graphic novels',
  'cookery',
  'physics',
  'picture books',
  'business',
] as const;
export const MAX_NEW_BOOKS = 20;

/** Long enough to stay prerendered, short enough to recover by itself. */
const RETRY_SOON = { stale: 60, revalidate: 60, expire: 3600 };

function logFailure(scope: string, error: unknown): void {
  console.error(
    `[${scope}] Open Library failed:`,
    error instanceof Error ? error.name : 'UnknownError',
  );
}

function isShelfReady(book: UnifiedMediaItem): boolean {
  return Boolean(book.posterUrl && book.author);
}

/** One from each list in turn, without repeating a book. */
export function mixBooks(
  lists: readonly (readonly UnifiedMediaItem[])[],
  limit: number,
): UnifiedMediaItem[] {
  const mixed = new Map<string, UnifiedMediaItem>();
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let index = 0; index < longest; index++) {
    for (const list of lists) {
      const book = list[index];
      if (book && mixed.size < limit && !mixed.has(book.externalId)) {
        mixed.set(book.externalId, book);
      }
    }
  }
  return [...mixed.values()];
}

/**
 * This week's most wanted books, mixed with other kinds that the overall list
 * leaves out. Refreshed every hour, empty on failure.
 */
export async function getFeaturedBooks(): Promise<UnifiedMediaItem[]> {
  'use cache';

  const lists: UnifiedMediaItem[][] = [];
  let hasFailed = false;
  const collect = async (request: () => Promise<UnifiedMediaItem[]>) => {
    try {
      lists.push((await request()).filter(isShelfReady));
    } catch (error) {
      hasFailed = true;
      logFailure('getFeaturedBooks', error);
    }
  };

  await collect(() => fetchTrendingBooks(TRENDING_FETCH_LIMIT));
  // One at a time: Open Library asks for few requests per second.
  for (const subject of SHELF_SUBJECTS) {
    await collect(() => fetchBooksBySubject(subject, BOOKS_PER_SUBJECT));
  }

  if (hasFailed) {
    cacheLife(RETRY_SOON);
  } else {
    cacheLife('hours');
  }
  return withTitles(mixBooks(lists, MAX_FEATURED));
}

/** The latest releases, newest first, refreshed every hour. */
export async function getNewBooks(): Promise<NewBook[]> {
  'use cache';

  try {
    const today = new Date().toISOString().slice(0, 10);
    const books = await fetchNewBooks(today, MAX_NEW_BOOKS);
    if (books.length > 0) {
      cacheLife('hours');
      return await withTitles(books);
    }
  } catch (error) {
    logFailure('getNewBooks', error);
  }

  cacheLife(RETRY_SOON);
  return [];
}
