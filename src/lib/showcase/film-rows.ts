import { cacheLife } from 'next/cache';
import { z } from 'zod';
import {
  applyTmdbAuth,
  buildSignal,
  extractReleaseYear,
  TMDB_API_BASE_URL,
} from '@/lib/adapters/tmdb.adapter';
import { withTitles } from '@/lib/media/titles.service';
import type { UnifiedMediaItem } from '@/types/media';

const POSTER_URL = 'https://image.tmdb.org/t/p/w500';
const ANILIST_URL = 'https://graphql.anilist.co';
const ANILIST_IMAGES = 'https://s4.anilist.co/';
const TIMEOUT_MS = 8000;
const ANIMATION_GENRE = 16;
const RECENT_DAYS = 60;
const RECENT_PER_FORMAT = 8;
const MAX_PER_ROW = 20;
/** Keeps out the hundreds of daily shows and unknown films. */
const MIN_RECENT_VOTES = 5;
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
const anilistSchema = z.object({
  id: z.number().int().positive(),
  title: z.object({
    english: z.string().nullish(),
    romaji: z.string().nullish(),
  }),
  coverImage: z.object({ extraLarge: z.string().startsWith(ANILIST_IMAGES) }),
  episodes: z.number().int().nullish(),
  startDate: z.object({
    year: z.number().nullish(),
    month: z.number().nullish(),
    day: z.number().nullish(),
  }),
});

/** With the day it came out, as YYYY-MM-DD, to put the newest first. */
interface DatedItem {
  item: UnifiedMediaItem;
  releasedOn: string;
}

export function toTmdbItem(
  value: unknown,
  type: 'movie' | 'tv',
): DatedItem | null {
  const parsed = tmdbSchema.safeParse(value);
  if (!parsed.success || parsed.data.adult) {
    return null;
  }
  const raw = parsed.data;
  const title = (type === 'movie' ? raw.title : raw.name)?.trim();
  // Anime has its own row, from AniList.
  const isAnime =
    raw.original_language === 'ja' && raw.genre_ids?.includes(ANIMATION_GENRE);
  if (!title || isAnime) {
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

export function toAnimeItem(value: unknown): DatedItem | null {
  const parsed = anilistSchema.safeParse(value);
  const title =
    parsed.data?.title.english?.trim() || parsed.data?.title.romaji?.trim();
  if (!parsed.success || !title) {
    return null;
  }
  const { id, coverImage, episodes, startDate } = parsed.data;
  const { year, month, day } = startDate;
  return {
    releasedOn:
      year && month && day
        ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        : '',
    item: {
      externalId: String(id),
      source: 'anilist',
      type: 'anime',
      title,
      originalTitle: null,
      posterUrl: coverImage.extraLarge,
      releaseYear: year ?? null,
      totalEpisodes: episodes ?? null,
      overview: null,
    },
  };
}

async function fetchTmdb(
  path: string,
  type: 'movie' | 'tv',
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

/** `since` and `until` as YYYYMMDD, or null for any date. */
async function fetchAnime(
  since: number | null,
  until: number | null,
): Promise<DatedItem[]> {
  const response = await fetch(ANILIST_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      query: `query ($since: FuzzyDateInt, $until: FuzzyDateInt) {
        Page(page: 1, perPage: ${MAX_PER_ROW}) {
          media(type: ANIME, isAdult: false, sort: [TRENDING_DESC], startDate_greater: $since, startDate_lesser: $until) {
            id title { english romaji } coverImage { extraLarge } episodes startDate { year month day }
          }
        }
      }`,
      // A null filter would match nothing.
      variables: since && until ? { since, until } : {},
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`AniList request failed with HTTP ${response.status}.`);
  }
  const { data } = z
    .object({
      data: z.object({ Page: z.object({ media: z.array(z.unknown()) }) }),
    })
    .parse(await response.json());
  return data.Page.media.flatMap((value) => toAnimeItem(value) ?? []);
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
  const toNumber = (date: string) => Number(date.replaceAll('-', ''));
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
    attempt(fetchAnime(toNumber(since), toNumber(today) + 1)),
    attempt(fetchTmdb('/trending/movie/week', 'movie')),
    attempt(fetchTmdb('/trending/tv/week', 'tv')),
    attempt(fetchAnime(null, null)),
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
