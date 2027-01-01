import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPortugueseSynopsis } from '@/lib/media/portuguese-synopsis';

const fetchMock = vi.fn();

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

  it('resolves to null when TMDB fails', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    await expect(fetchPortugueseSynopsis('tv', 1)).resolves.toBeNull();
  });
});
