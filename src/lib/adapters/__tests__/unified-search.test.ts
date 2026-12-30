import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  UpstreamSearchError,
  type AdapterCandidateItem,
  type MediaProviderAdapter,
} from '../types';
import { clearSearchCache, unifiedSearch } from '../unified-search';

function createMockAdapter(
  source: 'tmdb' | 'mangaupdates' | 'openlibrary',
  impl: MediaProviderAdapter['search'],
): MediaProviderAdapter {
  return {
    source,
    search: vi.fn(impl),
  };
}

function makeCandidate(
  overrides: Partial<AdapterCandidateItem['item']> &
    Pick<AdapterCandidateItem['item'], 'externalId' | 'source' | 'type' | 'title'>,
  meta?: { popularity?: number },
): AdapterCandidateItem {
  return {
    item: {
      originalTitle: null,
      posterUrl: null,
      releaseYear: null,
      totalEpisodes: overrides.type === 'movie' ? 1 : null,
      overview: null,
      ...overrides,
    },
    ...meta,
  };
}

describe('unifiedSearch', () => {
  beforeEach(() => {
    clearSearchCache();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    clearSearchCache();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('ranks by title match and fame, without internal data', async () => {
    const title = (externalId: string, name: string, popularity: number) =>
      makeCandidate(
        { externalId, source: 'tmdb', type: 'tv', title: name },
        { popularity },
      );
    const tmdb = createMockAdapter('tmdb', async () => [
      title('501', 'The Frieren Chronicles', 20),
      title('500', 'Frieren', 10),
      title('209867', "Frieren: Beyond Journey's End", 50000),
    ]);

    const response = await unifiedSearch(
      { q: 'Frieren', type: 'all', limit: 20 },
      { adapters: { tmdb } },
    );

    expect(response.meta).toEqual({
      total: 3,
      sources: { tmdb: 'ok', mangaupdates: 'skipped', openlibrary: 'skipped' },
    });
    // A famous near match goes before an obscure exact one ("Frieren").
    expect(response.items.map((item) => item.externalId)).toEqual([
      '209867',
      '500',
      '501',
    ]);
    for (const item of response.items) {
      expect('popularity' in item).toBe(false);
    }
  });

  it('ignores accents when matching titles', async () => {
    const tmdb = createMockAdapter('tmdb', async () => [
      makeCandidate(
        { externalId: '2', source: 'tmdb', type: 'anime', title: 'Dai-Shogun' },
        { popularity: 2500 },
      ),
      makeCandidate(
        { externalId: '1', source: 'tmdb', type: 'tv', title: 'Shōgun' },
        { popularity: 900 },
      ),
    ]);

    const response = await unifiedSearch(
      { q: 'shogun', type: 'all', limit: 20 },
      { adapters: { tmdb } },
    );

    expect(response.items[0].title).toBe('Shōgun');
  });

  it('asks only the providers of each type, and copes when one fails', async () => {
    const tmdb = createMockAdapter('tmdb', async () => []);
    const openlibrary = createMockAdapter('openlibrary', async () => [
      makeCandidate({
        externalId: '10',
        source: 'openlibrary',
        type: 'book',
        title: 'Monster',
      }),
    ]);
    const mangaupdates = createMockAdapter('mangaupdates', async () => {
      throw new Error('down');
    });
    const adapters = { tmdb, mangaupdates, openlibrary };

    const anime = await unifiedSearch(
      { q: 'monster', type: 'anime', limit: 10 },
      { adapters },
    );
    expect(anime.meta.sources).toEqual({
      tmdb: 'ok',
      mangaupdates: 'skipped',
      openlibrary: 'skipped',
    });

    const books = await unifiedSearch(
      { q: 'monster', type: 'book', limit: 10 },
      { adapters },
    );
    expect(books.meta).toEqual({
      total: 1,
      sources: { tmdb: 'skipped', mangaupdates: 'error', openlibrary: 'ok' },
    });
    expect(tmdb.search).toHaveBeenCalledTimes(1);
  });

  it('throws UpstreamSearchError when all requested providers fail', async () => {
    const tmdb = createMockAdapter('tmdb', async () => {
      throw new Error('TMDB 500');
    });

    await expect(
      unifiedSearch(
        { q: 'frieren', type: 'all', limit: 10 },
        { adapters: { tmdb } },
      ),
    ).rejects.toBeInstanceOf(UpstreamSearchError);
  });

  it('caches healthy responses for 60s and never caches degraded responses', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));

    const tmdb = createMockAdapter('tmdb', async () => [
      makeCandidate({
        externalId: '1',
        source: 'tmdb',
        type: 'movie',
        title: 'Interstellar',
      }),
    ]);

    await unifiedSearch(
      { q: 'Interstellar', type: 'all', limit: 10 },
      { adapters: { tmdb } },
    );
    await unifiedSearch(
      { q: 'interstellar', type: 'all', limit: 10 },
      { adapters: { tmdb } },
    );
    expect(tmdb.search).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(60_001);

    await unifiedSearch(
      { q: 'Interstellar', type: 'all', limit: 10 },
      { adapters: { tmdb } },
    );
    expect(tmdb.search).toHaveBeenCalledTimes(2);

    // Degraded response must not be cached
    const mangaupdates = createMockAdapter('mangaupdates', async () => {
      throw new Error('down');
    });
    const openlibrary = createMockAdapter('openlibrary', async () => []);
    for (let attempt = 0; attempt < 2; attempt++) {
      await unifiedSearch(
        { q: 'matrix', type: 'book', limit: 10 },
        { adapters: { tmdb, mangaupdates, openlibrary } },
      );
    }

    expect(mangaupdates.search).toHaveBeenCalledTimes(2);
  });
});
