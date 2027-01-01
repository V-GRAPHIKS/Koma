import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));

import { getTitles, pickPortugalTitle, withTitles } from '../titles.service';
import type { UnifiedMediaItem } from '@/types/media';

const portugal = (data: object) => ({
  translations: [
    {
      iso_639_1: 'pt',
      iso_3166_1: 'BR',
      data: { title: 'Velozes e Furiosos' },
    },
    { iso_639_1: 'pt', iso_3166_1: 'PT', data },
  ],
});
const film: UnifiedMediaItem = {
  externalId: '9799',
  source: 'tmdb',
  type: 'movie',
  title: 'The Fast and the Furious',
  originalTitle: null,
  posterUrl: null,
  releaseYear: 2001,
  totalEpisodes: 1,
  overview: null,
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('pickPortugalTitle', () => {
  it('uses the title in Portugal and never the one in Brazil', () => {
    expect(pickPortugalTitle(portugal({ title: 'Velocidade Furiosa' }))).toBe(
      'Velocidade Furiosa',
    );
    expect(pickPortugalTitle(portugal({ title: '' }))).toBeNull();
    expect(pickPortugalTitle(portugal({ name: 'Os Simpsons' }))).toBe(
      'Os Simpsons',
    );
    expect(pickPortugalTitle({})).toBeNull();
  });
});

describe('getTitles', () => {
  it('only asks for titles that can be in another language', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const manga = {
      source: 'mangaupdates',
      type: 'book',
      externalId: '1',
    } as const;
    expect(await getTitles([film], 'en')).toEqual({
      titles: {},
      hasFailed: false,
    });
    expect((await getTitles([manga], 'pt')).titles).toEqual({});
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('gives lists both titles, and none in a language that failed', async () => {
    vi.stubEnv('TMDB_API_KEY', 'test');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json(portugal({ title: 'Velocidade Furiosa' })),
      )
      .mockResolvedValueOnce(new Response(null, { status: 500 }));
    vi.stubGlobal('fetch', fetchMock);

    expect((await withTitles([film]))[0].titles).toEqual({
      pt: 'Velocidade Furiosa',
      en: 'The Fast and the Furious',
    });
    expect((await withTitles([film]))[0].titles).toEqual({
      en: 'The Fast and the Furious',
    });
  });
});
