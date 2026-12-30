import { cacheLife } from 'next/cache';
import { z } from 'zod';
import { fetchBookTitles } from '@/lib/adapters/openlibrary.adapter';
import {
  applyTmdbAuth,
  buildSignal,
  TMDB_API_BASE_URL,
} from '@/lib/adapters/tmdb.adapter';
import type { Locale } from '@/lib/i18n/types';
import type { UnifiedMediaItem } from '@/types/media';
import { getTitleKey, hasTitleIn, type TitleRef } from './titles';

/** Requests at the same time, below what TMDB allows. */
const CONCURRENCY = 10;

const translationsSchema = z.object({
  translations: z
    .array(
      z.object({
        iso_639_1: z.string().nullish(),
        iso_3166_1: z.string().nullish(),
        data: z
          .object({ title: z.string().nullish(), name: z.string().nullish() })
          .nullish(),
      }),
    )
    .nullish(),
});

/**
 * The title in Portugal. The one in Brazil is often another ("Velozes e
 * Furiosos"), so without the first the title stays in English.
 */
export function pickPortugalTitle(value: unknown): string | null {
  const data = translationsSchema
    .parse(value)
    .translations?.find(
      (item) => item.iso_639_1 === 'pt' && item.iso_3166_1 === 'PT',
    )?.data;
  return (data?.title ?? data?.name)?.trim() || null;
}

/** Failures throw, so they are never cached. */
async function getPortugalTitle(
  type: 'movie' | 'tv',
  id: string,
): Promise<string | null> {
  'use cache';
  cacheLife('days');

  const url = new URL(`${TMDB_API_BASE_URL}/${type}/${id}/translations`);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (!applyTmdbAuth(url, headers)) {
    throw new Error('TMDB credentials are not configured.');
  }
  const response = await fetch(url, { headers, signal: buildSignal() });
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`TMDB request failed with HTTP ${response.status}.`);
  }
  return pickPortugalTitle(await response.json());
}

/** Failures throw, so they are never cached. */
async function getBookTitles(
  ids: string[],
  locale: Locale,
): Promise<[id: string, title: string][]> {
  'use cache';
  cacheLife('days');

  return [...(await fetchBookTitles(ids, locale))];
}

export interface FoundTitles {
  /** By `getTitleKey`. A title without a translation is not here. */
  titles: Record<string, string>;
  hasFailed: boolean;
}

export async function getTitles(
  refs: readonly TitleRef[],
  locale: Locale,
): Promise<FoundTitles> {
  const wanted = refs.filter((ref) => hasTitleIn(ref, locale));
  const titles: Record<string, string> = {};
  let hasFailed = false;
  const attempt = async (request: () => Promise<void>) => {
    try {
      await request();
    } catch (error) {
      hasFailed = true;
      console.error(
        '[getTitles] Provider failed:',
        error instanceof Error ? error.name : 'UnknownError',
      );
    }
  };

  const books = wanted.filter((ref) => ref.source === 'openlibrary');
  const films = wanted.filter((ref) => ref.source === 'tmdb');
  const loadBooks = async () => {
    if (books.length === 0) {
      return;
    }
    const ids = [...new Set(books.map((ref) => ref.externalId))].sort();
    const found = new Map(await getBookTitles(ids, locale));
    for (const ref of books) {
      const title = found.get(ref.externalId);
      if (title) {
        titles[getTitleKey(ref)] = title;
      }
    }
  };
  const loadFilms = async () => {
    for (let start = 0; start < films.length; start += CONCURRENCY) {
      await Promise.all(
        films.slice(start, start + CONCURRENCY).map((ref) =>
          attempt(async () => {
            const title = await getPortugalTitle(
              ref.type === 'movie' ? 'movie' : 'tv',
              ref.externalId,
            );
            if (title) {
              titles[getTitleKey(ref)] = title;
            }
          }),
        ),
      );
    }
  };
  await Promise.all([attempt(loadBooks), loadFilms()]);
  return { titles, hasFailed };
}

/**
 * Lists of the public pages come with both titles, so that they are right
 * from the first moment. After a failure the browser asks again.
 */
export async function withTitles<T extends UnifiedMediaItem>(
  items: readonly T[],
): Promise<T[]> {
  const [pt, en] = await Promise.all([
    getTitles(items, 'pt'),
    getTitles(items, 'en'),
  ]);
  return items.map((item) => {
    const key = getTitleKey(item);
    return {
      ...item,
      titles: {
        ...(pt.hasFailed ? {} : { pt: pt.titles[key] ?? item.title }),
        ...(en.hasFailed ? {} : { en: en.titles[key] ?? item.title }),
      },
    };
  });
}
