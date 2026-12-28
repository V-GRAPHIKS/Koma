import type { SearchQueryInput } from '@/lib/validation/search';
import { AniListAdapter } from './anilist.adapter';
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
    anilist: MediaProviderAdapter;
    openlibrary?: MediaProviderAdapter;
  };
  bypassCache?: boolean;
}

const defaultAdapters = {
  tmdb: new TmdbAdapter(),
  anilist: new AniListAdapter(),
  openlibrary: new OpenLibraryAdapter(),
};

const searchCache = new Map<string, CacheEntry>();

export function clearSearchCache(): void {
  searchCache.clear();
}

function buildCacheKey(params: SearchQueryInput): string {
  return `${params.type}:${params.limit}:${params.q.toLowerCase()}`;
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

function buildTitleYearKey(title: string, releaseYear: number): string {
  return `${normalizeTitle(title)}::${releaseYear}`;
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

function deduplicateTmdbAgainstAniList(
  tmdbCandidates: AdapterCandidateItem[],
  anilistCandidates: AdapterCandidateItem[],
): AdapterCandidateItem[] {
  const anilistTitleYearKeys = new Set<string>();

  for (const candidate of anilistCandidates) {
    const { releaseYear, title, originalTitle } = candidate.item;
    if (releaseYear === null) {
      continue;
    }

    anilistTitleYearKeys.add(buildTitleYearKey(title, releaseYear));
    if (originalTitle) {
      anilistTitleYearKeys.add(buildTitleYearKey(originalTitle, releaseYear));
    }
  }

  return tmdbCandidates.filter((candidate) => {
    if (candidate.isJapaneseAnimation) {
      return false;
    }

    const { releaseYear, title, originalTitle } = candidate.item;
    if (releaseYear !== null) {
      if (anilistTitleYearKeys.has(buildTitleYearKey(title, releaseYear))) {
        return false;
      }

      if (
        originalTitle &&
        anilistTitleYearKeys.has(buildTitleYearKey(originalTitle, releaseYear))
      ) {
        return false;
      }
    }

    return true;
  });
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
  const shouldQueryTmdb =
    params.type === 'all' || params.type === 'movie' || params.type === 'tv';
  const shouldQueryAnilist = params.type === 'all' || params.type === 'anime';
  // Books have their own tab, and Open Library is too slow to hold back the rest.
  const shouldQueryBooks = params.type === 'book';

  let tmdbStatus: ProviderStatus = 'skipped';
  let anilistStatus: ProviderStatus = 'skipped';
  let openlibraryStatus: ProviderStatus = 'skipped';
  let tmdbCandidates: AdapterCandidateItem[] = [];
  let bookCandidates: AdapterCandidateItem[] = [];
  let anilistCandidates: AdapterCandidateItem[] = [];

  const providerOptions = {
    query: params.q,
    type: params.type,
    limit: params.limit,
    signal: options?.signal,
  };

  if (shouldQueryTmdb && shouldQueryAnilist) {
    const [tmdbResult, anilistResult] = await Promise.allSettled([
      adapters.tmdb.search(providerOptions),
      adapters.anilist.search(providerOptions),
    ]);

    if (tmdbResult.status === 'fulfilled') {
      tmdbStatus = 'ok';
      tmdbCandidates = tmdbResult.value;
    } else {
      tmdbStatus = 'error';
      console.error(
        `[unifiedSearch] TMDB provider failed: ${getSafeErrorMessage(tmdbResult.reason)}`,
      );
    }

    if (anilistResult.status === 'fulfilled') {
      anilistStatus = 'ok';
      anilistCandidates = anilistResult.value;
    } else {
      anilistStatus = 'error';
      console.error(
        `[unifiedSearch] AniList provider failed: ${getSafeErrorMessage(anilistResult.reason)}`,
      );
    }
  } else if (shouldQueryTmdb) {
    try {
      tmdbCandidates = await adapters.tmdb.search(providerOptions);
      tmdbStatus = 'ok';
    } catch (error) {
      tmdbStatus = 'error';
      console.error(
        `[unifiedSearch] TMDB provider failed: ${getSafeErrorMessage(error)}`,
      );
    }
  } else if (shouldQueryAnilist) {
    try {
      anilistCandidates = await adapters.anilist.search(providerOptions);
      anilistStatus = 'ok';
    } catch (error) {
      anilistStatus = 'error';
      console.error(
        `[unifiedSearch] AniList provider failed: ${getSafeErrorMessage(error)}`,
      );
    }
  } else if (shouldQueryBooks) {
    try {
      const openlibrary = adapters.openlibrary ?? defaultAdapters.openlibrary;
      bookCandidates = await openlibrary.search(providerOptions);
      openlibraryStatus = 'ok';
    } catch (error) {
      openlibraryStatus = 'error';
      console.error(
        `[unifiedSearch] Open Library provider failed: ${getSafeErrorMessage(error)}`,
      );
    }
  }

  const allRequestedFailed =
    (!shouldQueryTmdb || tmdbStatus === 'error') &&
    (!shouldQueryAnilist || anilistStatus === 'error') &&
    (!shouldQueryBooks || openlibraryStatus === 'error');

  if (allRequestedFailed) {
    throw new UpstreamSearchError(
      'Todos os provedores de pesquisa solicitados falharam.',
    );
  }

  const filteredTmdbCandidates =
    params.type === 'all' && anilistStatus === 'ok'
      ? deduplicateTmdbAgainstAniList(tmdbCandidates, anilistCandidates)
      : tmdbCandidates;

  const combinedCandidates = [
    ...filteredTmdbCandidates,
    ...anilistCandidates,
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
        anilist: anilistStatus,
        openlibrary: openlibraryStatus,
      },
    },
  };

  if (
    tmdbStatus !== 'error' &&
    anilistStatus !== 'error' &&
    openlibraryStatus !== 'error'
  ) {
    setCachedResponse(cacheKey, response);
  }

  return response;
}
