import { cacheLife } from 'next/cache';
import { z } from 'zod';
import {
  applyTmdbAuth,
  buildSignal,
  extractReleaseYear,
  isJapaneseAnimation,
  TMDB_API_BASE_URL,
} from '@/lib/adapters/tmdb.adapter';
import { ANIME_FILTER, getAiringAnime } from '@/lib/showcase/anime-filter';
import { withTitles } from '@/lib/media/titles.service';
import type { UnifiedMediaItem } from '@/types/media';

const POSTER_URL = 'https://image.tmdb.org/t/p/w500';
const RECENT_DAYS = 60;
const RECENT_PER_FORMAT = 8;
const MAX_PER_ROW = 20;
/** Keeps out the hundreds of daily shows and unknown films. */
const MIN_RECENT_VOTES = 5;
/** A new anime takes longer to get votes on TMDB. */
const MIN_RECENT_ANIME_VOTES = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const RETRY_SOON = { stale: 60, revalidate: 60, expire: 3600 };

export interface FilmRows {
  recent: UnifiedMediaItem[];
  movies: UnifiedMediaItem[];
  tv: UnifiedMediaItem[];
  anime: UnifiedMediaItem[];
}

const tmdbSchema = z.object({
  id: z.number().int().positive(),
  adult: z.boolean().nullish(),
  title: z.string().nullish(),
  name: z.string().nullish(),
  poster_path: z.string().startsWith('/'),
  release_date: z.string().nullish(),
  first_air_date: z.string().nullish(),
  genre_ids: z.array(z.number()).nullish(),
  original_language: z.string().nullish(),
});
/** With the day it came out, as YYYY-MM-DD, to put the newest first. */
interface DatedItem {
  item: UnifiedMediaItem;
  releasedOn: string;
}

export function toTmdbItem(
  value: unknown,
  type: 'movie' | 'tv' | 'anime',
): DatedItem | null {
  const parsed = tmdbSchema.safeParse(value);
  if (!parsed.success || parsed.data.adult) {
    return null;
  }
  const raw = parsed.data;
  const title = (type === 'movie' ? raw.title : raw.name)?.trim();
  // Anime has a row of its own.
  if (!title || (type === 'tv' && isJapaneseAnimation(raw))) {
    return null;
  }
  const date = type === 'movie' ? raw.release_date : raw.first_air_date;
  return {
    releasedOn: date ?? '',
    item: {
      externalId: String(raw.id),
      source: 'tmdb',
      type,
      title,
      originalTitle: null,
      posterUrl: POSTER_URL + raw.poster_path,
      releaseYear: extractReleaseYear(date),
      totalEpisodes: type === 'movie' ? 1 : null,
      overview: null,
    },
  };
}

async function fetchTmdb(
  path: string,
  type: 'movie' | 'tv' | 'anime',
  params: Record<string, string> = {},
): Promise<DatedItem[]> {
  const url = new URL(TMDB_API_BASE_URL + path);
  url.search = new URLSearchParams({
    language: 'en-US',
    include_adult: 'false',
    ...params,
  }).toString();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (!applyTmdbAuth(url, headers)) {
    throw new Error('TMDB credentials are not configured.');
  }
  const response = await fetch(url, { headers, signal: buildSignal() });
  if (!response.ok) {
    throw new Error(`TMDB request failed with HTTP ${response.status}.`);
  }
  const { results } = z
    .object({ results: z.array(z.unknown()) })
    .parse(await response.json());
  return results.flatMap((value) => toTmdbItem(value, type) ?? []);
}

/** The best known of each format, all together with the newest first. */
export function mixRecent(
  lists: readonly (readonly DatedItem[])[],
  today: string,
): UnifiedMediaItem[] {
  return lists
    .flatMap((list) =>
      list
        .filter(({ releasedOn }) => releasedOn && releasedOn <= today)
        .slice(0, RECENT_PER_FORMAT),
    )
    .sort((a, b) => b.releasedOn.localeCompare(a.releasedOn))
    .map(({ item }) => item);
}

/** What came out lately and what is trending, refreshed every hour. */
export async function getFilmRows(): Promise<FilmRows> {
  'use cache';

  let hasFailed = false;
  const attempt = async (request: Promise<DatedItem[]>) => {
    try {
      return await request;
    } catch (error) {
      hasFailed = true;
      console.error(
        '[getFilmRows] Provider failed:',
        error instanceof Error ? error.name : 'UnknownError',
      );
      return [];
    }
  };

  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  const since = new Date(now - RECENT_DAYS * DAY_MS).toISOString().slice(0, 10);
  const popular = {
    sort_by: 'popularity.desc',
    'vote_count.gte': String(MIN_RECENT_VOTES),
  };
  const [newMovies, newTv, newAnime, movies, tv, anime] = await Promise.all([
    attempt(
      fetchTmdb('/discover/movie', 'movie', {
        ...popular,
        'primary_release_date.gte': since,
        'primary_release_date.lte': today,
      }),
    ),
    attempt(
      fetchTmdb('/discover/tv', 'tv', {
        ...popular,
        'first_air_date.gte': since,
        'first_air_date.lte': today,
      }),
    ),
    attempt(
      fetchTmdb('/discover/tv', 'anime', {
        ...ANIME_FILTER,
        'vote_count.gte': String(MIN_RECENT_ANIME_VOTES),
        'first_air_date.gte': since,
        'first_air_date.lte': today,
      }),
    ),
    attempt(fetchTmdb('/trending/movie/week', 'movie')),
    attempt(fetchTmdb('/trending/tv/week', 'tv')),
    attempt(fetchTmdb('/discover/tv', 'anime', getAiringAnime(new Date(now)))),
  ]);

  const toRow = (list: readonly DatedItem[]) =>
    withTitles(list.slice(0, MAX_PER_ROW).map(({ item }) => item));
  const rows = {
    recent: await withTitles(mixRecent([newMovies, newTv, newAnime], today)),
    movies: await toRow(movies),
    tv: await toRow(tv),
    anime: await toRow(anime),
  };
  if (hasFailed) {
    cacheLife(RETRY_SOON);
  } else {
    cacheLife('hours');
  }
  return rows;
}
