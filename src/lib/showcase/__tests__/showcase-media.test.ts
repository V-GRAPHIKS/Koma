import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchHeroShowcasePoolUncached,
  fetchShowcaseMediaUncached,
  heroPoolToUnifiedMediaItems,
  sanitizeShowcaseImageUrl,
  SHOWCASE_MEDIA_IDS,
  type HeroShowcaseItem,
} from '../showcase-media';
import { dictionaries } from '../../i18n/dictionaries';

describe('sanitizeShowcaseImageUrl', () => {
  it('accepts https URLs from the TMDB image host', () => {
    expect(
      sanitizeShowcaseImageUrl('https://image.tmdb.org/t/p/w500/dune2.jpg'),
    ).toBe('https://image.tmdb.org/t/p/w500/dune2.jpg');

    expect(
      sanitizeShowcaseImageUrl('  https://image.tmdb.org/t/p/w500/a.jpg  '),
    ).toBe('https://image.tmdb.org/t/p/w500/a.jpg');
  });

  it('rejects non-https, disallowed hostnames, credentials, invalid URLs, and empty values', () => {
    expect(
      sanitizeShowcaseImageUrl('http://image.tmdb.org/t/p/w500/dune2.jpg'),
    ).toBeNull();
    expect(
      sanitizeShowcaseImageUrl('http://image.tmdb.org/cover.jpg'),
    ).toBeNull();
    expect(
      sanitizeShowcaseImageUrl('https://cdn.example.com/poster.jpg'),
    ).toBeNull();
    expect(
      sanitizeShowcaseImageUrl('https://image.tmdb.org.evil.com/poster.jpg'),
    ).toBeNull();
    expect(
      sanitizeShowcaseImageUrl('https://s4.anilist.co/cover.jpg'),
    ).toBeNull();
    expect(
      sanitizeShowcaseImageUrl('https://user:pass@image.tmdb.org/poster.jpg'),
    ).toBeNull();
    expect(sanitizeShowcaseImageUrl('not-a-valid-url')).toBeNull();
    expect(sanitizeShowcaseImageUrl('   ')).toBeNull();
    expect(sanitizeShowcaseImageUrl(null)).toBeNull();
    expect(sanitizeShowcaseImageUrl(undefined)).toBeNull();
  });
});

describe('landing catalog pool', () => {
  it('holds 21 unique titles with artwork, 7 of each format', () => {
    for (const locale of ['pt', 'en'] as const) {
      const cards = dictionaries[locale].landing.catalogSection.items;

      expect(cards).toHaveLength(21);
      expect(new Set(cards.map((card) => card.id)).size).toBe(21);
      expect([...SHOWCASE_MEDIA_IDS].sort()).toEqual(
        cards.map((card) => card.id).sort(),
      );

      for (const format of ['movie', 'tv', 'anime'] as const) {
        expect(cards.filter((card) => card.formatKey === format)).toHaveLength(
          7,
        );
      }
    }
  });
});

describe('fetchShowcaseMediaUncached', () => {
  const originalEnv = { ...process.env };
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.TMDB_READ_ACCESS_TOKEN;
    delete process.env.TMDB_API_KEY;
    fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('maps the titles with posterUrl and backdropUrl', async () => {
    process.env.TMDB_READ_ACCESS_TOKEN = 'test-tmdb-bearer';

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);

      const headers = new Headers(init?.headers);
      expect(headers.get('Authorization')).toBe('Bearer test-tmdb-bearer');

      if (url === 'https://api.themoviedb.org/3/movie/693134') {
        return new Response(
          JSON.stringify({
            poster_path: '/dune-part-two.jpg',
            backdrop_path: '/dune-part-two-backdrop.jpg',
          }),
          { status: 200 },
        );
      }

      if (url === 'https://api.themoviedb.org/3/movie/666277') {
        return new Response(
          JSON.stringify({
            poster_path: '/past-lives.jpg',
            backdrop_path: '/past-lives-backdrop.jpg',
          }),
          { status: 200 },
        );
      }

      if (url === 'https://api.themoviedb.org/3/tv/95396') {
        return new Response(
          JSON.stringify({
            poster_path: '/severance.jpg',
            backdrop_path: '/severance-backdrop.jpg',
          }),
          { status: 200 },
        );
      }

      if (url === 'https://api.themoviedb.org/3/tv/209867') {
        return new Response(
          JSON.stringify({
            poster_path: '/frieren.jpg',
            backdrop_path: '/frieren-backdrop.jpg',
          }),
          { status: 200 },
        );
      }

      if (url === 'https://api.themoviedb.org/3/tv/126308') {
        return new Response(
          JSON.stringify({
            poster_path: '/shogun.jpg',
            backdrop_path: '/shogun-backdrop.jpg',
          }),
          { status: 200 },
        );
      }

      return new Response(null, { status: 404 });
    });

    const result = await fetchShowcaseMediaUncached();

    expect(fetchMock).toHaveBeenCalledTimes(21);
    expect(result).toEqual({
      frieren: {
        posterUrl: 'https://image.tmdb.org/t/p/w500/frieren.jpg',
        backdropUrl: 'https://image.tmdb.org/t/p/original/frieren-backdrop.jpg',
      },
      'dune-2': {
        posterUrl: 'https://image.tmdb.org/t/p/w500/dune-part-two.jpg',
        backdropUrl:
          'https://image.tmdb.org/t/p/original/dune-part-two-backdrop.jpg',
      },
      'past-lives': {
        posterUrl: 'https://image.tmdb.org/t/p/w500/past-lives.jpg',
        backdropUrl: 'https://image.tmdb.org/t/p/original/past-lives-backdrop.jpg',
      },
      severance: {
        posterUrl: 'https://image.tmdb.org/t/p/w500/severance.jpg',
        backdropUrl: 'https://image.tmdb.org/t/p/original/severance-backdrop.jpg',
      },
      shogun: {
        posterUrl: 'https://image.tmdb.org/t/p/w500/shogun.jpg',
        backdropUrl: 'https://image.tmdb.org/t/p/original/shogun-backdrop.jpg',
      },
    });
  });

  it('is empty, without asking TMDB, when the credentials are missing', async () => {
    await expect(fetchShowcaseMediaUncached()).resolves.toEqual({});
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('degrades gracefully when TMDB requests fail or reject without throwing', async () => {
    process.env.TMDB_API_KEY = 'test-v3-api-key';

    fetchMock.mockImplementation(async (input) => {
      const url = String(input);

      if (url.includes('/movie/693134') && url.includes('api_key=test-v3-api-key')) {
        return new Response(
          JSON.stringify({
            poster_path: '/dune-2-v3.jpg',
            backdrop_path: null,
          }),
          { status: 200 },
        );
      }

      if (url.includes('/tv/95396')) {
        throw new Error('Request timed out');
      }

      return new Response('Upstream error', { status: 503 });
    });

    const result = await fetchShowcaseMediaUncached();

    expect(result).toEqual({
      'dune-2': {
        posterUrl: 'https://image.tmdb.org/t/p/w500/dune-2-v3.jpg',
        backdropUrl: null,
      },
    });
  });
});

function anime(id: number) {
  return {
    id,
    name: `Anime ${id}`,
    adult: false,
    poster_path: `/a-${id}.jpg`,
    backdrop_path: `/ab-${id}.jpg`,
    overview: `Synopsis ${id}.`,
    first_air_date: '2023-09-29',
    vote_average: 8.8,
    genre_ids: [16],
    original_language: 'ja',
  };
}

describe('fetchHeroShowcasePoolUncached', () => {
  const originalEnv = { ...process.env };
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.TMDB_READ_ACCESS_TOKEN;
    delete process.env.TMDB_API_KEY;
    fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('interleaves Movies, TV and Anime while filtering missing artwork, adult items, and anime among the series', async () => {
    process.env.TMDB_READ_ACCESS_TOKEN = 'test-hero-bearer';

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);

      if (url.includes('/trending/') && url.includes('language=pt-PT')) {
        const ids = url.includes('/movie/') ? [693134, 666277] : [95396, 126308];
        return new Response(
          JSON.stringify({
            results: ids.map((id) => ({ id, overview: `Sinopse ${id}.` })),
          }),
          { status: 200 },
        );
      }

      if (url.startsWith('https://api.themoviedb.org/3/trending/movie/week')) {
        expect(url).toContain('language=en-US');
        expect(url).toContain('include_adult=false');
        const headers = new Headers(init?.headers);
        expect(headers.get('Authorization')).toBe('Bearer test-hero-bearer');

        return new Response(
          JSON.stringify({
            results: [
              {
                id: 693134,
              title: 'Dune: Part Two',
                adult: false,
                poster_path: '/dune2-poster.jpg',
                backdrop_path: '/dune2-backdrop.jpg',
                overview: 'Paul Atreides unites with the Fremen across Arrakis.',
                release_date: '2024-02-27',
                vote_average: 8.16,
              },
              {
                id: 999001,
                title: 'Adult Filtered Movie',
                adult: true,
                poster_path: '/adult-p.jpg',
                backdrop_path: '/adult-b.jpg',
                overview: 'Should be filtered out.',
                release_date: '2025-01-01',
                vote_average: 7.5,
              },
              {
                id: 999002,
                title: 'No Backdrop Movie',
                adult: false,
                poster_path: '/no-bd-p.jpg',
                backdrop_path: null,
                overview: 'Missing backdrop should be excluded.',
                release_date: '2025-01-01',
                vote_average: 7.9,
              },
              {
                id: 999003,
                title: 'Empty Overview Movie',
                adult: false,
                poster_path: '/empty-p.jpg',
                backdrop_path: '/empty-b.jpg',
                overview: '   ',
                release_date: '2025-01-01',
                vote_average: 7.4,
              },
              {
                id: 666277,
                title: 'Past Lives',
                adult: false,
                poster_path: '/past-lives-poster.jpg',
                backdrop_path: '/past-lives-backdrop.jpg',
                overview: 'Two deeply connected childhood friends reunite decades later.',
                release_date: '2023-06-02',
                vote_average: 0,
              },
            ],
          }),
          { status: 200 },
        );
      }

      if (url.startsWith('https://api.themoviedb.org/3/trending/tv/week')) {
        expect(url).toContain('language=en-US');
        expect(url).toContain('include_adult=false');

        return new Response(
          JSON.stringify({
            results: [
              {
                id: 95396,
                name: 'Severance',
                adult: false,
                poster_path: '/severance-poster.jpg',
                backdrop_path: '/severance-backdrop.jpg',
                overview: 'Memories surgically divided between work and personal life.',
                first_air_date: '2022-02-18',
                vote_average: 8.42,
                genre_ids: [18, 9648, 10765],
                original_language: 'en',
              },
              {
                id: 209867,
                name: 'Anime Among The Series',
                adult: false,
                poster_path: '/jp-anime-p.jpg',
                backdrop_path: '/jp-anime-b.jpg',
                overview: 'It has a list of its own.',
                first_air_date: '2023-09-29',
                vote_average: 8.9,
                genre_ids: [16, 10759],
                original_language: 'ja',
              },
              {
                id: 126308,
                name: 'Shogun',
                adult: false,
                poster_path: '/shogun-poster.jpg',
                backdrop_path: '/shogun-backdrop.jpg',
                overview: 'In feudal Japan, Lord Yoshii Toranaga fights for survival.',
                first_air_date: '2024-02-27',
                vote_average: 8.65,
                genre_ids: [18, 10768],
                original_language: 'ja',
              },
              {
                id: 999004,
                name: 'Missing Poster Series',
                adult: false,
                poster_path: null,
                backdrop_path: '/missing-p-bd.jpg',
                overview: 'No poster.',
                first_air_date: '2024-05-01',
                vote_average: 8.0,
                genre_ids: [18],
                original_language: 'en',
              },
            ],
          }),
          { status: 200 },
        );
      }

      if (url.startsWith('https://api.themoviedb.org/3/discover/tv')) {
        expect(url).toContain('with_original_language=ja');
        expect(url).toContain('with_genres=16');

        return new Response(
          JSON.stringify({ results: [anime(209867), anime(220542)] }),
          { status: 200 },
        );
      }

      return new Response(null, { status: 404 });
    });

    const pool = await fetchHeroShowcasePoolUncached();

    expect(pool.map((item) => item.id)).toEqual([
      'tmdb:movie:693134',
      'tmdb:tv:95396',
      'tmdb:anime:209867',
      'tmdb:movie:666277',
      'tmdb:tv:126308',
      'tmdb:anime:220542',
    ]);
    expect(pool.map((item) => item.formatKey)).toEqual([
      'movie',
      'tv',
      'anime',
      'movie',
      'tv',
      'anime',
    ]);

    expect(pool[0]).toEqual({
      id: 'tmdb:movie:693134',
      externalId: '693134',
      formatKey: 'movie',
      title: 'Dune: Part Two',
      year: '2024',
      releaseYear: 2024,
      totalEpisodes: 1,
      score: '8.2',
      progress: '1 / 1',
      synopsis: 'Paul Atreides unites with the Fremen across Arrakis.',
      synopsisPt: 'Sinopse 693134.',
      posterUrl: 'https://image.tmdb.org/t/p/w500/dune2-poster.jpg',
      backdropUrl: 'https://image.tmdb.org/t/p/original/dune2-backdrop.jpg',
    });

    expect(pool[2]).toMatchObject({
      externalId: '209867',
      formatKey: 'anime',
      title: 'Anime 209867',
      releaseYear: 2023,
      totalEpisodes: null,
      score: '8.8',
    });

    expect(pool[3].score).toBe('8.5');
    expect(pool[4].progress).toBe('Top');
  });

  it('keeps the lists that answer when another one fails', async () => {
    await expect(fetchHeroShowcasePoolUncached()).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();

    process.env.TMDB_API_KEY = 'test-key';
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/trending/tv/week')) {
        throw new Error('Network timeout');
      }
      return url.includes('/discover/tv')
        ? new Response(JSON.stringify({ results: [anime(220542)] }))
        : new Response('Service unavailable', { status: 503 });
    });

    const pool = await fetchHeroShowcasePoolUncached();
    expect(pool.map((item) => item.id)).toEqual(['tmdb:anime:220542']);
  });

  it('caps the interleaved pool at 25 unique items and truncates long synopses cleanly', async () => {
    process.env.TMDB_READ_ACCESS_TOKEN = 'test-cap-bearer';
    const longOverview =
      'A sweeping cinematic chronicle spanning generations across distant star systems, intricate political alliances, ancient prophecies, and quiet personal sacrifices that reshape the fate of an entire civilization forever.';

    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/trending/movie/week')) {
        return new Response(
          JSON.stringify({
            results: Array.from({ length: 12 }, (_, idx) => ({
              id: 100 + idx,
              title: `Movie ${idx + 1}`,
              adult: false,
              poster_path: `/m-${idx}.jpg`,
              backdrop_path: `/mb-${idx}.jpg`,
              overview: idx === 0 ? longOverview : `Movie synopsis ${idx + 1}.`,
              release_date: '2025-03-01',
              vote_average: 8.1,
            })),
          }),
          { status: 200 },
        );
      }
      if (url.includes('/trending/tv/week')) {
        return new Response(
          JSON.stringify({
            results: Array.from({ length: 12 }, (_, idx) => ({
              id: 200 + idx,
              name: `Series ${idx + 1}`,
              adult: false,
              poster_path: `/t-${idx}.jpg`,
              backdrop_path: `/tb-${idx}.jpg`,
              overview: `Series synopsis ${idx + 1}.`,
              first_air_date: '2025-04-01',
              vote_average: 8.3,
              genre_ids: [18],
              original_language: 'en',
            })),
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          results: Array.from({ length: 12 }, (_, idx) => anime(300 + idx)),
        }),
        { status: 200 },
      );
    });

    const pool = await fetchHeroShowcasePoolUncached();

    expect(pool).toHaveLength(25);
    expect(new Set(pool.map((item) => item.id)).size).toBe(25);
    expect(pool[0].synopsis.length).toBeLessThanOrEqual(180);
    expect(pool[0].synopsis.endsWith('…')).toBe(true);

    // Every slice of 5 items includes all 3 formats
    for (let start = 0; start < 25; start += 5) {
      const sliceFormats = new Set(
        pool.slice(start, start + 5).map((item) => item.formatKey),
      );
      expect(sliceFormats).toEqual(new Set(['movie', 'tv', 'anime']));
    }
  });
});

describe('hero pool Portuguese synopses', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('looks up missing translations and drops titles without one', async () => {
    vi.stubEnv('TMDB_READ_ACCESS_TOKEN', 'test-token');
    const movie = (id: number, overview: string) => ({
      id,
      title: `Movie ${id}`,
      poster_path: '/p.jpg',
      backdrop_path: '/b.jpg',
      overview,
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        const url = new URL(input);
        const body = url.pathname.endsWith('/trending/movie/week')
          ? url.searchParams.get('language') === 'pt-PT'
            ? { results: [movie(1, 'Um.'), movie(2, ''), movie(3, '')] }
            : { results: [movie(1, 'One.'), movie(2, 'Two.'), movie(3, 'Three.')] }
          : url.pathname.endsWith('/movie/2/translations')
            ? {
                translations: [
                  {
                    iso_639_1: 'pt',
                    iso_3166_1: 'BR',
                    data: { overview: 'Dois.' },
                  },
                ],
              }
            : {};
        return new Response(JSON.stringify(body), { status: 200 });
      }),
    );

    const pool = await fetchHeroShowcasePoolUncached();

    expect(pool.map((item) => [item.synopsis, item.synopsisPt])).toEqual([
      ['One.', 'Um.'],
      ['Two.', 'Dois.'],
    ]);
  });
});

describe('heroPoolToUnifiedMediaItems', () => {
  it('converts movie, tv, and anime HeroShowcaseItems to canonical UnifiedMediaItem contracts', () => {
    const samplePool: HeroShowcaseItem[] = [
      {
        id: 'tmdb:movie:693134',
        externalId: '693134',
        formatKey: 'movie',
        title: 'Dune: Part Two',
        year: '2024',
        releaseYear: 2024,
        totalEpisodes: 1,
        score: '8.2',
        progress: '1 / 1',
        synopsis: 'Paul Atreides unites with the Fremen.',
        synopsisPt: null,
        posterUrl: 'https://image.tmdb.org/t/p/w500/dune2.jpg',
        backdropUrl: 'https://image.tmdb.org/t/p/original/dune2-bd.jpg',
      },
      {
        id: 'tmdb:tv:95396',
        externalId: '95396',
        formatKey: 'tv',
        title: 'Severance',
        year: '2022',
        releaseYear: 2022,
        totalEpisodes: null,
        score: '8.4',
        progress: 'Top',
        synopsis: 'Memories surgically divided between work and home.',
        synopsisPt: null,
        posterUrl: 'https://image.tmdb.org/t/p/w500/severance.jpg',
        backdropUrl: 'https://image.tmdb.org/t/p/original/severance-bd.jpg',
      },
      {
        id: 'tmdb:anime:209867',
        externalId: '209867',
        formatKey: 'anime',
        title: "Frieren: Beyond Journey's End",
        year: '2023',
        releaseYear: 2023,
        totalEpisodes: 28,
        score: '9.1',
        progress: '28 ep.',
        synopsis: '',
        synopsisPt: null,
        posterUrl: 'https://image.tmdb.org/t/p/w500/frieren.jpg',
        backdropUrl: 'https://image.tmdb.org/t/p/original/frieren-bd.jpg',
      },
    ];

    expect(heroPoolToUnifiedMediaItems(samplePool)).toEqual([
      {
        externalId: '693134',
        source: 'tmdb',
        type: 'movie',
        title: 'Dune: Part Two',
        originalTitle: null,
        posterUrl: 'https://image.tmdb.org/t/p/w500/dune2.jpg',
        releaseYear: 2024,
        totalEpisodes: 1,
        overview: 'Paul Atreides unites with the Fremen.',
      },
      {
        externalId: '95396',
        source: 'tmdb',
        type: 'tv',
        title: 'Severance',
        originalTitle: null,
        posterUrl: 'https://image.tmdb.org/t/p/w500/severance.jpg',
        releaseYear: 2022,
        totalEpisodes: null,
        overview: 'Memories surgically divided between work and home.',
      },
      {
        externalId: '209867',
        source: 'tmdb',
        type: 'anime',
        title: "Frieren: Beyond Journey's End",
        originalTitle: null,
        posterUrl: 'https://image.tmdb.org/t/p/w500/frieren.jpg',
        releaseYear: 2023,
        totalEpisodes: 28,
        overview: null,
      },
    ]);
  });
});
