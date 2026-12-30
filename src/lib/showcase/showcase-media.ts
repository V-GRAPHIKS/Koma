import { cacheLife } from 'next/cache';
import { z } from 'zod';
import { isJapaneseAnimation } from '@/lib/adapters/tmdb.adapter';
import { fetchPortugueseSynopsis } from '@/lib/media/portuguese-synopsis';
import { getAiringAnime } from '@/lib/showcase/anime-filter';
import { TMDB_SHOWCASE_TARGETS } from '@/lib/showcase/showcase-sources';
import { getTitleKey } from '@/lib/media/titles';
import { getTitles } from '@/lib/media/titles.service';
import type { UnifiedMediaItem } from '@/types/media';

export type ShowcaseMediaId =
  | 'frieren'
  | 'dune-2'
  | 'severance'
  | 'past-lives'
  | 'shogun'
  | 'apothecary'
  | 'fma-brotherhood'
  | 'steins-gate'
  | 'attack-on-titan'
  | 'vinland-saga'
  | 'cowboy-bebop'
  | 'oppenheimer'
  | 'parasite'
  | 'poor-things'
  | 'everything-everywhere'
  | 'spider-verse'
  | 'the-bear'
  | 'succession'
  | 'andor'
  | 'arcane'
  | 'the-last-of-us';

export interface ShowcaseMediaArtwork {
  posterUrl: string | null;
  backdropUrl: string | null;
}

export type ShowcaseMediaMap = Partial<
  Record<ShowcaseMediaId, ShowcaseMediaArtwork>
>;

export interface HeroShowcaseItem {
  id: string;
  externalId: string;
  formatKey: 'movie' | 'tv' | 'anime';
  title: string;
  year: string;
  releaseYear: number | null;
  totalEpisodes: number | null;
  score: string;
  progress: string;
  /** English synopsis. */
  synopsis: string;
  synopsisPt: string | null;
  /** The title in Portugal, when it is another one. */
  titlePt?: string;
  posterUrl: string;
  backdropUrl: string;
}

/** The little a poster on the sign-in pages needs. */
export type AuthWallPoster = Pick<
  HeroShowcaseItem,
  'id' | 'title' | 'year' | 'score' | 'posterUrl'
>;

interface HeroCandidate {
  item: HeroShowcaseItem;
  loadSynopsisPt: (signal: AbortSignal) => Promise<string | null>;
}

const HERO_POOL_MAX_PER_SOURCE = 10;
const HERO_POOL_MAX_ITEMS = 25;
const TRENDING_POOL_MAX_ITEMS = 30;
const HERO_CANDIDATES_PER_SOURCE = 16;
const HERO_TRANSLATION_TIMEOUT_MS = 8000;
const HERO_SYNOPSIS_MAX_LENGTH = 180;

const TMDB_API_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_POSTER_BASE_URL = 'https://image.tmdb.org/t/p/w500';
// The hero is wider than TMDB's largest preset; next/image resizes the original.
const TMDB_BACKDROP_BASE_URL = 'https://image.tmdb.org/t/p/original';
const SHOWCASE_FETCH_TIMEOUT_MS = 3500;

const ALLOWED_SHOWCASE_IMAGE_HOSTS = new Set<string>(['image.tmdb.org']);

/** Every title with a known artwork source. */
export const SHOWCASE_MEDIA_IDS: readonly ShowcaseMediaId[] = 
  TMDB_SHOWCASE_TARGETS.map((target) => target.id);

const tmdbShowcaseDetailsSchema = z.object({
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
});

const tmdbTrendingMovieItemSchema = z.object({
  id: z.number().int(),
  title: z.string().nullable().optional(),
  adult: z.boolean().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
  overview: z.string().nullable().optional(),
  release_date: z.string().nullable().optional(),
  vote_average: z.number().nullable().optional(),
});

const tmdbTrendingMoviesResponseSchema = z.object({
  results: z.array(tmdbTrendingMovieItemSchema).optional(),
});

const tmdbTrendingOverviewsSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.number().int(),
        overview: z.string().nullable().optional(),
      }),
    )
    .optional(),
});

const tmdbTrendingTvItemSchema = z.object({
  id: z.number().int(),
  name: z.string().nullable().optional(),
  adult: z.boolean().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
  overview: z.string().nullable().optional(),
  first_air_date: z.string().nullable().optional(),
  vote_average: z.number().nullable().optional(),
  genre_ids: z.array(z.number().int()).nullable().optional(),
  original_language: z.string().nullable().optional(),
});

const tmdbTrendingTvResponseSchema = z.object({
  results: z.array(tmdbTrendingTvItemSchema).optional(),
});

export function sanitizeShowcaseImageUrl(
  url: string | null | undefined,
): string | null {
  if (!url) {
    return null;
  }

  const trimmed = url.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return null;
    }

    if (parsed.username || parsed.password) {
      return null;
    }

    if (!ALLOWED_SHOWCASE_IMAGE_HOSTS.has(parsed.hostname)) {
      return null;
    }

    return parsed.toString();
  } catch {
    return null;
  }
}

function buildTmdbImageUrl(
  baseUrl: string,
  path: string | null | undefined,
): string | null {
  const trimmed = path?.trim();
  if (!trimmed || !trimmed.startsWith('/')) {
    return null;
  }

  return sanitizeShowcaseImageUrl(`${baseUrl}${trimmed}`);
}

function applyTmdbAuth(url: URL, headers: Record<string, string>): boolean {
  const readAccessToken = process.env.TMDB_READ_ACCESS_TOKEN?.trim();
  const apiKey = process.env.TMDB_API_KEY?.trim();

  if (readAccessToken) {
    headers.Authorization = `Bearer ${readAccessToken}`;
    return true;
  }

  if (apiKey) {
    url.searchParams.set('api_key', apiKey);
    return true;
  }

  return false;
}

async function fetchSingleTmdbShowcaseItem(
  target: (typeof TMDB_SHOWCASE_TARGETS)[number],
): Promise<[ShowcaseMediaId, ShowcaseMediaArtwork] | null> {
  const url = new URL(
    `${TMDB_API_BASE_URL}/${target.mediaType}/${target.tmdbId}`,
  );
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (!applyTmdbAuth(url, headers)) {
    return null;
  }

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(SHOWCASE_FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      return null;
    }

    const payload: unknown = await response.json();
    const parsed = tmdbShowcaseDetailsSchema.safeParse(payload);
    if (!parsed.success) {
      return null;
    }

    const posterUrl = buildTmdbImageUrl(
      TMDB_POSTER_BASE_URL,
      parsed.data.poster_path,
    );
    const backdropUrl = buildTmdbImageUrl(
      TMDB_BACKDROP_BASE_URL,
      parsed.data.backdrop_path,
    );

    return [
      target.id,
      {
        posterUrl,
        backdropUrl,
      },
    ];
  } catch {
    return null;
  }
}

export async function fetchShowcaseMediaUncached(): Promise<ShowcaseMediaMap> {
  const result: ShowcaseMediaMap = {};

  const hasReadAccessToken = Boolean(process.env.TMDB_READ_ACCESS_TOKEN?.trim());
  const hasApiKey = Boolean(process.env.TMDB_API_KEY?.trim());
  if (!hasReadAccessToken && !hasApiKey) {
    return result;
  }

  const settled = await Promise.allSettled(
    TMDB_SHOWCASE_TARGETS.map((target) => fetchSingleTmdbShowcaseItem(target)),
  );

  for (const outcome of settled) {
    if (outcome.status === 'fulfilled' && outcome.value !== null) {
      const [id, artwork] = outcome.value;
      result[id] = artwork;
    }
  }

  return result;
}

export async function getShowcaseMedia(): Promise<ShowcaseMediaMap> {
  'use cache';
  cacheLife('days');

  return fetchShowcaseMediaUncached();
}

function extractYearFromDate(dateStr: string | null | undefined): string {
  if (!dateStr) {
    return '';
  }

  const match = /^(\d{4})/.exec(dateStr.trim());
  return match ? match[1] : '';
}

function truncateSynopsis(
  raw: string | null | undefined,
  maxLength = HERO_SYNOPSIS_MAX_LENGTH,
): string {
  if (!raw) {
    return '';
  }

  const collapsed = raw.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= maxLength) {
    return collapsed;
  }

  const slice = collapsed.slice(0, maxLength - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cut =
    lastSpace >= Math.floor(maxLength * 0.6)
      ? slice.slice(0, lastSpace)
      : slice;

  return `${cut.replace(/[,.;:!?-]+$/, '').trim()}…`;
}

function formatTmdbScore(voteAverage: number | null | undefined): string {
  if (
    typeof voteAverage === 'number' &&
    Number.isFinite(voteAverage) &&
    voteAverage > 0
  ) {
    return voteAverage.toFixed(1);
  }

  return '8.5';
}

/** Portuguese synopses of a trending list, keyed by TMDB id. */
async function fetchTmdbTrendingOverviewsPt(
  type: 'movie' | 'tv',
): Promise<Map<number, string>> {
  const overviews = new Map<number, string>();
  const url = new URL(`${TMDB_API_BASE_URL}/trending/${type}/week`);
  url.searchParams.set('language', 'pt-PT');
  url.searchParams.set('include_adult', 'false');

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (!applyTmdbAuth(url, headers)) {
    return overviews;
  }

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(SHOWCASE_FETCH_TIMEOUT_MS),
    });
    if (!response.ok) {
      return overviews;
    }

    const parsed = tmdbTrendingOverviewsSchema.safeParse(await response.json());
    for (const { id, overview } of parsed.data?.results ?? []) {
      if (overview?.trim()) {
        overviews.set(id, overview);
      }
    }
  } catch {
    // Missing entries are looked up individually.
  }

  return overviews;
}

/**
 * Fills in the Portuguese synopses and keeps only titles that have one, so the
 * hero never mixes languages. Without any translation, all titles are kept.
 */
async function localizeHeroItems(
  candidates: readonly HeroCandidate[],
): Promise<HeroShowcaseItem[]> {
  const signal = AbortSignal.timeout(HERO_TRANSLATION_TIMEOUT_MS);
  const items = await Promise.all(
    candidates.map(async ({ item, loadSynopsisPt }) => {
      const synopsisPt = truncateSynopsis(await loadSynopsisPt(signal)) || null;
      return { ...item, synopsisPt };
    }),
  );
  const translated = items.filter((item) => item.synopsisPt !== null);

  return (translated.length > 0 ? translated : items).slice(
    0,
    HERO_POOL_MAX_PER_SOURCE,
  );
}

async function fetchTmdbTrendingMovies(): Promise<HeroShowcaseItem[]> {
  const url = new URL(`${TMDB_API_BASE_URL}/trending/movie/week`);
  url.searchParams.set('language', 'en-US');
  url.searchParams.set('include_adult', 'false');

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (!applyTmdbAuth(url, headers)) {
    return [];
  }

  try {
    const [response, overviewsPt] = await Promise.all([
      fetch(url.toString(), {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(SHOWCASE_FETCH_TIMEOUT_MS),
      }),
      fetchTmdbTrendingOverviewsPt('movie'),
    ]);

    if (!response.ok) {
      return [];
    }

    const payload: unknown = await response.json();
    const parsed = tmdbTrendingMoviesResponseSchema.safeParse(payload);
    if (!parsed.success) {
      return [];
    }

    const items: HeroCandidate[] = [];
    for (const movie of parsed.data.results ?? []) {
      if (items.length >= HERO_CANDIDATES_PER_SOURCE) {
        break;
      }

      if (movie.adult === true) {
        continue;
      }

      const title = movie.title?.trim();
      const synopsis = truncateSynopsis(movie.overview);
      const posterUrl = buildTmdbImageUrl(
        TMDB_POSTER_BASE_URL,
        movie.poster_path,
      );
      const backdropUrl = buildTmdbImageUrl(
        TMDB_BACKDROP_BASE_URL,
        movie.backdrop_path,
      );

      if (!title || !synopsis || !posterUrl || !backdropUrl) {
        continue;
      }

      const year = extractYearFromDate(movie.release_date);
      const releaseYear = year ? Number.parseInt(year, 10) : null;

      items.push({
        item: {
          id: `tmdb:movie:${movie.id}`,
          externalId: String(movie.id),
          formatKey: 'movie',
          title,
          year,
          releaseYear,
          totalEpisodes: 1,
          score: formatTmdbScore(movie.vote_average),
          progress: '1 / 1',
          synopsis,
          synopsisPt: null,
          posterUrl,
          backdropUrl,
        },
        loadSynopsisPt: async (signal) =>
          overviewsPt.get(movie.id) ??
          fetchPortugueseSynopsis('movie', movie.id, signal),
      });
    }

    return await localizeHeroItems(items);
  } catch {
    return [];
  }
}

async function fetchTmdbShows(
  type: 'tv' | 'anime',
): Promise<HeroShowcaseItem[]> {
  const url = new URL(
    `${TMDB_API_BASE_URL}/${type === 'anime' ? 'discover/tv' : 'trending/tv/week'}`,
  );
  if (type === 'anime') {
    url.search = new URLSearchParams(getAiringAnime(new Date())).toString();
  }
  url.searchParams.set('language', 'en-US');
  url.searchParams.set('include_adult', 'false');

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (!applyTmdbAuth(url, headers)) {
    return [];
  }

  try {
    const [response, overviewsPt] = await Promise.all([
      fetch(url.toString(), {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(SHOWCASE_FETCH_TIMEOUT_MS),
      }),
      type === 'tv'
        ? fetchTmdbTrendingOverviewsPt('tv')
        : new Map<number, string>(),
    ]);

    if (!response.ok) {
      return [];
    }

    const payload: unknown = await response.json();
    const parsed = tmdbTrendingTvResponseSchema.safeParse(payload);
    if (!parsed.success) {
      return [];
    }

    const items: HeroCandidate[] = [];
    for (const show of parsed.data.results ?? []) {
      if (items.length >= HERO_CANDIDATES_PER_SOURCE) {
        break;
      }

      if (show.adult === true) {
        continue;
      }

      if (type === 'tv' && isJapaneseAnimation(show)) {
        continue;
      }

      const title = show.name?.trim();
      const synopsis = truncateSynopsis(show.overview);
      const posterUrl = buildTmdbImageUrl(
        TMDB_POSTER_BASE_URL,
        show.poster_path,
      );
      const backdropUrl = buildTmdbImageUrl(
        TMDB_BACKDROP_BASE_URL,
        show.backdrop_path,
      );

      if (!title || !synopsis || !posterUrl || !backdropUrl) {
        continue;
      }

      const year = extractYearFromDate(show.first_air_date);
      const releaseYear = year ? Number.parseInt(year, 10) : null;

      items.push({
        item: {
          id: `tmdb:${type}:${show.id}`,
          externalId: String(show.id),
          formatKey: type,
          title,
          year,
          releaseYear,
          totalEpisodes: null,
          score: formatTmdbScore(show.vote_average),
          progress: 'Top',
          synopsis,
          synopsisPt: null,
          posterUrl,
          backdropUrl,
        },
        loadSynopsisPt: async (signal) =>
          overviewsPt.get(show.id) ??
          fetchPortugueseSynopsis('tv', show.id, signal),
      });
    }

    return await localizeHeroItems(items);
  } catch {
    return [];
  }
}

function interleaveHeroPools(
  movies: readonly HeroShowcaseItem[],
  tv: readonly HeroShowcaseItem[],
  anime: readonly HeroShowcaseItem[],
  maxItems = HERO_POOL_MAX_ITEMS,
): HeroShowcaseItem[] {
  const buckets = [movies, tv, anime];
  const maxLength = Math.max(movies.length, tv.length, anime.length);
  const combined: HeroShowcaseItem[] = [];
  const seenIds = new Set<string>();

  for (let idx = 0; idx < maxLength && combined.length < maxItems; idx += 1) {
    for (const bucket of buckets) {
      if (combined.length >= maxItems) {
        break;
      }

      const item = bucket[idx];
      if (!item || seenIds.has(item.id)) {
        continue;
      }

      seenIds.add(item.id);
      combined.push(item);
    }
  }

  return combined;
}

export async function fetchHeroShowcasePoolUncached(
  maxItems = HERO_POOL_MAX_ITEMS,
): Promise<HeroShowcaseItem[]> {
  const [moviesOutcome, tvOutcome, animeOutcome] = await Promise.allSettled([
    fetchTmdbTrendingMovies(),
    fetchTmdbShows('tv'),
    fetchTmdbShows('anime'),
  ]);

  const movies =
    moviesOutcome.status === 'fulfilled' ? moviesOutcome.value : [];
  const tv = tvOutcome.status === 'fulfilled' ? tvOutcome.value : [];
  const anime = animeOutcome.status === 'fulfilled' ? animeOutcome.value : [];

  return interleaveHeroPools(movies, tv, anime, maxItems);
}

async function getTrendingPool(): Promise<HeroShowcaseItem[]> {
  'use cache';
  cacheLife('hours');

  try {
    const pool = await fetchHeroShowcasePoolUncached(TRENDING_POOL_MAX_ITEMS);
    const { titles } = await getTitles(heroPoolToUnifiedMediaItems(pool), 'pt');
    return pool.map((item) => ({
      ...item,
      titlePt:
        titles[
          getTitleKey({
            source: 'tmdb',
            type: item.formatKey,
            externalId: item.externalId,
          })
        ],
    }));
  } catch {
    return [];
  }
}

export async function getHeroShowcasePool(): Promise<HeroShowcaseItem[]> {
  return (await getTrendingPool()).slice(0, HERO_POOL_MAX_ITEMS);
}

/** Up to 30 trending titles, alternating movie, TV and anime. */
export async function getLandingSearchRecommendations(): Promise<
  UnifiedMediaItem[]
> {
  return heroPoolToUnifiedMediaItems(await getTrendingPool());
}

/** Up to 30 posters for the sign-in pages, from the same cached titles. */
export async function getAuthWallPosters(): Promise<AuthWallPoster[]> {
  return (await getTrendingPool()).map(
    ({ id, title, year, score, posterUrl }) => ({
      id,
      title,
      year,
      score,
      posterUrl,
    }),
  );
}

export function heroPoolToUnifiedMediaItems(
  pool: readonly HeroShowcaseItem[],
): UnifiedMediaItem[] {
  return pool.map((item) => ({
    externalId: item.externalId,
    source: 'tmdb',
    type: item.formatKey,
    title: item.title,
    ...(item.titlePt ? { titles: { pt: item.titlePt } } : {}),
    originalTitle: null,
    posterUrl: item.posterUrl,
    releaseYear: item.releaseYear,
    totalEpisodes: item.totalEpisodes,
    overview: item.synopsis || null,
  }));
}

export async function getSpotlightRecommendations(): Promise<
  UnifiedMediaItem[]
> {
  const pool = await getHeroShowcasePool();
  return heroPoolToUnifiedMediaItems(pool);
}
