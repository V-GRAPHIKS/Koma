import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchAnimePortugueseSynopsis,
  fetchPortugueseSynopsis,
} from '@/lib/media/portuguese-synopsis';

const fetchMock = vi.fn();

function mockResults(...results: object[]) {
  fetchMock.mockImplementation(
    async () => new Response(JSON.stringify({ results }), { status: 200 }),
  );
}

function show(name: string, year: number, overview = `${name} ${year}`) {
  return {
    id: year,
    name,
    original_name: name,
    first_air_date: `${year}-01-01`,
    genre_ids: [16],
    overview,
  };
}

function find(titles: string[], year: number | null, isMovie = false) {
  return fetchAnimePortugueseSynopsis({ titles, year, isMovie });
}

describe('Portuguese synopses', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('TMDB_READ_ACCESS_TOKEN', 'test-token');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('prefers pt-PT over pt-BR', async () => {
    const translation = (country: string) => ({
      iso_639_1: 'pt',
      iso_3166_1: country,
      data: { overview: country },
    });
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ translations: [translation('BR'), translation('PT')] }),
      ),
    );

    await expect(fetchPortugueseSynopsis('tv', 1)).resolves.toBe('PT');
  });

  it.each([
    'Black Clover Season 2',
    'Black Clover 2nd Season',
    'Black Clover II',
    'Black Clover Final Season',
    'Black Clover: Some Named Arc',
  ])('matches the parent show for "%s"', async (title) => {
    mockResults(show('Black Clover', 2017));
    await expect(find([title], 2026)).resolves.toBe('Black Clover 2017');
  });

  it('strips Japanese and full-width season markers', async () => {
    mockResults(show('薬屋のひとりごと', 2023, 'Maomao'));
    await expect(find(['薬屋のひとりごと 第3期'], 2026)).resolves.toBe('Maomao');
    await expect(find(['薬屋のひとりごとⅡ'], 2025)).resolves.toBe('Maomao');
  });

  it('tells remakes apart by year', async () => {
    mockResults(show('Hunter x Hunter', 1999), show('Hunter x Hunter', 2011));
    await expect(find(['Hunter x Hunter'], 1999)).resolves.toBe(
      'Hunter x Hunter 1999',
    );
    await expect(find(['HUNTER×HUNTER (2011)', 'Hunter x Hunter (2011)'], 2011))
      .resolves.toBe('Hunter x Hunter 2011');
  });

  it('rejects unrelated, later or live-action results', async () => {
    mockResults(
      show('Black Cloverfield', 2017),
      show('Black Clover', 2030),
      { ...show('Black Clover', 2017), genre_ids: [18] },
    );
    await expect(find(['Black Clover'], 2017)).resolves.toBeNull();
  });

  it('resolves to null when TMDB fails', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    await expect(find(['Black Clover'], 2017)).resolves.toBeNull();
  });
});
