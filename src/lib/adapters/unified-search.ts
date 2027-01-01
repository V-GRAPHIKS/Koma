import type { SearchQueryInput } from '@/lib/validation/search';
import { MangaUpdatesAdapter } from './mangaupdates.adapter';
import { OpenLibraryAdapter } from './openlibrary.adapter';
import { TmdbAdapter } from './tmdb.adapter';
import {
  UpstreamSearchError,
  type AdapterCandidateItem,
  type MediaProviderAdapter,
  type ProviderStatus,
  type UnifiedSearchResponse,
} from './types';

const CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 200;

interface CacheEntry {
  expiresAt: number;
  response: UnifiedSearchResponse;
}

export interface UnifiedSearchOptions {
  signal?: AbortSignal;
  adapters?: {
    tmdb: MediaProviderAdapter;
    mangaupdates?: MediaProviderAdapter;
    openlibrary?: MediaProviderAdapter;
  };
  bypassCache?: boolean;
}

const defaultAdapters = {
  tmdb: new TmdbAdapter(),
  mangaupdates: new MangaUpdatesAdapter(),
  openlibrary: new OpenLibraryAdapter(),
};

const searchCache = new Map<string, CacheEntry>();

export function clearSearchCache(): void {
  searchCache.clear();
}

function buildCacheKey(params: SearchQueryInput): string {
  return `${params.type}:${params.shelf ?? 'all'}:${params.limit}:${params.q.toLowerCase()}`;
}

function getCachedResponse(key: string): UnifiedSearchResponse | null {
  const entry = searchCache.get(key);
  if (!entry) {
    return null;
  }

  if (entry.expiresAt <= Date.now()) {
    searchCache.delete(key);
    return null;
  }

  return entry.response;
}

function setCachedResponse(
  key: string,
  response: UnifiedSearchResponse,
): void {
  const now = Date.now();

  if (searchCache.size >= MAX_CACHE_ENTRIES) {
    for (const [existingKey, existingEntry] of searchCache.entries()) {
      if (existingEntry.expiresAt <= now) {
        searchCache.delete(existingKey);
      }
    }
  }

  while (searchCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    searchCache.delete(oldestKey);
  }

  searchCache.set(key, {
    expiresAt: now + CACHE_TTL_MS,
    response,
  });
}

function normalizeTitle(value: string): string {
  return value
    .normalize('NFKD')
    // Accents: "shogun" has to match "Shōgun".
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function computeTitleRelevance(
  title: string | null,
  rawQueryLower: string,
  normalizedQuery: string,
): number {
  if (!title) {
    return 0;
  }

  const rawLower = title.trim().toLowerCase();
  const normalized = normalizeTitle(title);

  if (rawLower === rawQueryLower || normalized === normalizedQuery) {
    return 3;
  }

  if (
    rawLower.startsWith(rawQueryLower) ||
    (normalizedQuery.length > 0 && normalized.startsWith(normalizedQuery))
  ) {
    return 2;
  }

  if (
    rawLower.includes(rawQueryLower) ||
    (normalizedQuery.length > 0 && normalized.includes(normalizedQuery))
  ) {
    return 1;
  }

  return 0;
}

function computeCandidateRelevance(
  candidate: AdapterCandidateItem,
  rawQueryLower: string,
  normalizedQuery: string,
): number {
  const primary = computeTitleRelevance(
    candidate.item.title,
    rawQueryLower,
    normalizedQuery,
  );
  const original = computeTitleRelevance(
    candidate.item.originalTitle,
    rawQueryLower,
    normalizedQuery,
  );

  return Math.max(primary, original);
}

function getSafeErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message.replace(/api_key=[^&\s]+/gi, 'api_key=[REDACTED]');
  }

  return 'Unknown upstream error';
}

export async function unifiedSearch(
  params: SearchQueryInput,
  options?: UnifiedSearchOptions,
): Promise<UnifiedSearchResponse> {
  const cacheKey = buildCacheKey(params);

  if (!options?.bypassCache) {
    const cached = getCachedResponse(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const adapters = options?.adapters ?? defaultAdapters;
  const shouldQueryTmdb = params.type !== 'book';
  const shouldQueryManga = params.type === 'book' && params.shelf !== 'book';
  // Books have their own tab, and Open Library is too slow to hold back the rest.
  const shouldQueryBooks =
    params.type === 'book' && params.shelf !== 'manga';

  let tmdbStatus: ProviderStatus = 'skipped';
  let mangaStatus: ProviderStatus = 'skipped';
  let openlibraryStatus: ProviderStatus = 'skipped';
  let tmdbCandidates: AdapterCandidateItem[] = [];
  let bookCandidates: AdapterCandidateItem[] = [];
  let mangaCandidates: AdapterCandidateItem[] = [];

  const providerOptions = {
    query: params.q,
    type: params.type,
    limit: params.limit,
    signal: options?.signal,
  };

  const mangaupdates = adapters.mangaupdates ?? defaultAdapters.mangaupdates;
  const openlibrary = adapters.openlibrary ?? defaultAdapters.openlibrary;
  const ask = async (
    wanted: boolean,
    name: string,
    adapter: MediaProviderAdapter,
  ): Promise<[ProviderStatus, AdapterCandidateItem[]]> => {
    if (!wanted) {
      return ['skipped', []];
    }

    try {
      return ['ok', await adapter.search(providerOptions)];
    } catch (error) {
      console.error(
        `[unifiedSearch] ${name} provider failed: ${getSafeErrorMessage(error)}`,
      );
      return ['error', []];
    }
  };

  [
    [tmdbStatus, tmdbCandidates],
    [mangaStatus, mangaCandidates],
    [openlibraryStatus, bookCandidates],
  ] = await Promise.all([
    ask(shouldQueryTmdb, 'TMDB', adapters.tmdb),
    ask(shouldQueryManga, 'MangaUpdates', mangaupdates),
    ask(shouldQueryBooks, 'Open Library', openlibrary),
  ]);

  const allRequestedFailed =
    (!shouldQueryTmdb || tmdbStatus === 'error') &&
    (!shouldQueryManga || mangaStatus === 'error') &&
    (!shouldQueryBooks || openlibraryStatus === 'error');

  if (allRequestedFailed) {
    throw new UpstreamSearchError(
      'Todos os provedores de pesquisa solicitados falharam.',
    );
  }

  const combinedCandidates = [
    ...tmdbCandidates,
    ...mangaCandidates,
    ...bookCandidates,
  ];

  const rawQueryLower = params.q.trim().toLowerCase();
  const normalizedQuery = normalizeTitle(params.q);

  const rankedItems = combinedCandidates
    .map((candidate) => ({
      candidate,
      // The log keeps an obscure exact match from hiding a famous near one.
      score:
        computeCandidateRelevance(candidate, rawQueryLower, normalizedQuery) +
        Math.log10(1 + (candidate.popularity ?? 0)),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, params.limit)
    .map((entry) => entry.candidate.item);

  const response: UnifiedSearchResponse = {
    query: params.q,
    items: rankedItems,
    meta: {
      total: rankedItems.length,
      sources: {
        tmdb: tmdbStatus,
        mangaupdates: mangaStatus,
        openlibrary: openlibraryStatus,
      },
    },
  };

  if (
    tmdbStatus !== 'error' &&
    mangaStatus !== 'error' &&
    openlibraryStatus !== 'error'
  ) {
    setCachedResponse(cacheKey, response);
  }

  return response;
}
