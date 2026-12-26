import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { transactionMock, selectLimitMock } = vi.hoisted(() => ({
  transactionMock: vi.fn(),
  selectLimitMock: vi.fn(),
}));

vi.mock('@/db', () => ({
  db: {
    transaction: transactionMock,
    select: () => ({
      from: () => ({ where: () => ({ limit: selectLimitMock }) }),
    }),
  },
}));

import {
  createUserEntry,
  EntryConflictError,
  EntryValidationError,
  isPgUniqueViolation,
  resolveCreateProgress,
  resolveEntryUpdate,
  serializeUserEntry,
  UpstreamMediaError,
} from '../entries.service';
import type { CreateEntryInput } from '@/lib/validation/entries';
import type { MediaDetailsDTO } from '@/types/media';

const trustedDetails: MediaDetailsDTO = {
  externalId: '27205',
  source: 'tmdb',
  type: 'movie',
  title: 'Inception',
  originalTitle: null,
  releaseYear: 2010,
  runtimeMinutes: 148,
  seasonCount: null,
  episodeCount: null,
  score: 8.4,
  genres: [],
  overview: null,
  overviewLanguage: null,
  posterUrl: 'https://image.tmdb.org/t/p/w500/inception.jpg',
  backdropUrl: null,
  trailerYoutubeId: null,
  credits: [],
  cast: [],
  images: [],
};

/** A request whose metadata differs from what the provider reports. */
const clientInput: CreateEntryInput = {
  media: {
    externalId: '27205',
    source: 'tmdb',
    type: 'movie',
    title: 'Client title',
    posterUrl: 'https://client.example/poster.jpg',
    releaseYear: 1900,
    totalEpisodes: 999,
  },
  status: 'planned',
  progress: 0,
  score: null,
  review: null,
};

const storedMedia = {
  id: 'media-uuid-1',
  externalId: '27205',
  source: 'tmdb',
  type: 'movie',
  title: 'Stored title',
  posterUrl: 'https://image.tmdb.org/t/p/w500/stored.jpg',
  releaseYear: 2010,
  totalEpisodes: 1,
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

/** Records what reaches the database inside the transaction. */
function mockTransaction(media: typeof storedMedia = storedMedia) {
  const writes = {
    mediaValues: [] as unknown[],
    mediaConflictSets: [] as Record<string, unknown>[],
    entryValues: [] as unknown[],
  };

  transactionMock.mockImplementationOnce(async (callback) =>
    callback({
      insert: () => {
        return {
          values: (value: Record<string, unknown>) => {
            if (!('userId' in value)) {
              writes.mediaValues.push(value);
              return {
                onConflictDoUpdate: (config: {
                  set: Record<string, unknown>;
                }) => {
                  writes.mediaConflictSets.push(config.set);
                  return { returning: async () => [media] };
                },
              };
            }
            writes.entryValues.push(value);
            return {
              returning: async () => [
                { id: 'entry-uuid-1', ...value, updatedAt: media.updatedAt },
              ],
            };
          },
        };
      },
    }),
  );

  return writes;
}

describe('entries.service', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  describe('serializeUserEntry', () => {
    it('serializes entry and media records to UserEntryDTO with ISO updatedAt', () => {
      const updatedAt = new Date('2026-01-15T12:30:00.000Z');
      const dto = serializeUserEntry({
        entry: {
          id: 'entry-1',
          status: 'watching',
          progress: 5,
          score: 8,
          review: 'Muito bom.',
          updatedAt,
        },
        media: {
          id: 'media-1',
          externalId: '1396',
          source: 'tmdb',
          type: 'tv',
          title: 'Breaking Bad',
          posterUrl: 'https://image.tmdb.org/t/p/w500/bb.jpg',
          releaseYear: 2008,
          totalEpisodes: 62,
        },
      });

      expect(dto).toEqual({
        id: 'entry-1',
        status: 'watching',
        progress: 5,
        score: 8,
        review: 'Muito bom.',
        updatedAt: '2026-01-15T12:30:00.000Z',
        media: {
          id: 'media-1',
          externalId: '1396',
          source: 'tmdb',
          type: 'tv',
          title: 'Breaking Bad',
          posterUrl: 'https://image.tmdb.org/t/p/w500/bb.jpg',
          releaseYear: 2008,
          totalEpisodes: 62,
        },
      });
    });
  });

  describe('isPgUniqueViolation', () => {
    it('detects Postgres 23505 on top-level error or nested cause', () => {
      expect(isPgUniqueViolation({ code: '23505' })).toBe(true);
      expect(
        isPgUniqueViolation(
          new Error('wrapper', { cause: { code: '23505' } }),
        ),
      ).toBe(true);
      expect(isPgUniqueViolation({ code: '22P02' })).toBe(false);
      expect(isPgUniqueViolation(null)).toBe(false);
    });
  });

  describe('resolveCreateProgress', () => {
    it('auto-fills progress when status is completed and progress is 0', () => {
      expect(resolveCreateProgress('completed', 0, 28)).toBe(28);
      expect(resolveCreateProgress('completed', 0, null)).toBe(0);
    });

    it('throws EntryValidationError when progress exceeds totalEpisodes', () => {
      expect(() => resolveCreateProgress('watching', 29, 28)).toThrow(
        EntryValidationError,
      );
    });
  });

  describe('resolveEntryUpdate', () => {
    const baseExisting = {
      status: 'watching' as const,
      progress: 11,
      score: null,
      review: null,
    };

    it('auto-transitions status to completed when progress reaches totalEpisodes without explicit status', () => {
      const next = resolveEntryUpdate(baseExisting, 12, { progress: 12 });
      expect(next.status).toBe('completed');
      expect(next.progress).toBe(12);
    });

    it('respects explicit status even when progress equals totalEpisodes', () => {
      const next = resolveEntryUpdate(baseExisting, 12, {
        progress: 12,
        status: 'watching',
      });
      expect(next.status).toBe('watching');
      expect(next.progress).toBe(12);
    });

    it('auto-fills progress when transitioning from 0 to completed without explicit progress', () => {
      const next = resolveEntryUpdate(
        { status: 'planned', progress: 0, score: null, review: null },
        24,
        { status: 'completed' },
      );
      expect(next.status).toBe('completed');
      expect(next.progress).toBe(24);
    });

    it('throws EntryValidationError when nextProgress exceeds totalEpisodes', () => {
      expect(() =>
        resolveEntryUpdate(baseExisting, 12, { progress: 13 }),
      ).toThrow(EntryValidationError);
    });
  });

  describe('createUserEntry', () => {
    beforeEach(() => {
      selectLimitMock.mockResolvedValue([]);
    });

    it('stores the provider metadata, never the client metadata', async () => {
      const writes = mockTransaction();
      const fetchDetails = vi.fn().mockResolvedValue(trustedDetails);

      await createUserEntry('user-uuid-1', clientInput, { fetchDetails });

      expect(fetchDetails).toHaveBeenCalledWith(
        'movie',
        '27205',
        'en',
        undefined,
      );
      const trusted = {
        title: 'Inception',
        posterUrl: 'https://image.tmdb.org/t/p/w500/inception.jpg',
        releaseYear: 2010,
        totalEpisodes: 1,
      };
      expect(writes.mediaValues[0]).toMatchObject(trusted);
      expect(writes.mediaConflictSets[0]).toMatchObject({
        title: 'Inception',
      });
      expect(JSON.stringify(writes.mediaValues)).not.toContain('client');
    });

    it('takes TV totals from the provider and fills completed progress', async () => {
      const writes = mockTransaction({
        ...storedMedia,
        type: 'tv',
        totalEpisodes: 62,
      });
      const fetchDetails = vi.fn().mockResolvedValue({
        ...trustedDetails,
        type: 'tv',
        episodeCount: 62,
      });

      const result = await createUserEntry(
        'user-uuid-1',
        {
          ...clientInput,
          media: { ...clientInput.media, type: 'tv' },
          status: 'completed',
        },
        { fetchDetails },
      );

      expect(writes.mediaValues[0]).toMatchObject({ totalEpisodes: 62 });
      expect(writes.entryValues[0]).toMatchObject({ progress: 62 });
      expect(result.media.totalEpisodes).toBe(62);
    });

    it.each([
      ['the provider fails', () => Promise.reject(new Error('HTTP 503'))],
      ['the provider has no such title', () => Promise.resolve(null)],
    ])('leaves a stored title untouched when %s', async (_label, respond) => {
      selectLimitMock.mockResolvedValue([storedMedia]);
      const writes = mockTransaction();
      vi.spyOn(console, 'error').mockImplementation(() => {});

      const result = await createUserEntry('user-uuid-1', clientInput, {
        fetchDetails: vi.fn(respond),
      });

      expect(writes.mediaValues).toHaveLength(0);
      expect(writes.entryValues[0]).toMatchObject({
        mediaItemId: 'media-uuid-1',
      });
      expect(result.media.title).toBe('Stored title');
    });

    it('rejects a new title when the provider fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});

      await expect(
        createUserEntry('user-uuid-1', clientInput, {
          fetchDetails: vi.fn().mockRejectedValue(new Error('HTTP 503')),
        }),
      ).rejects.toBeInstanceOf(UpstreamMediaError);
      expect(transactionMock).not.toHaveBeenCalled();
    });

    it('rejects a new title the provider does not know', async () => {
      await expect(
        createUserEntry('user-uuid-1', clientInput, {
          fetchDetails: vi.fn().mockResolvedValue(null),
        }),
      ).rejects.toBeInstanceOf(EntryValidationError);
      expect(transactionMock).not.toHaveBeenCalled();
    });

    it.each([
      ['a malformed id', { externalId: '27205/videos' }],
      ['a non-canonical id', { externalId: '027205' }],
      ['an anime from TMDB', { type: 'anime' as const }],
      ['a movie from AniList', { source: 'anilist' as const }],
    ])('rejects %s without calling the provider', async (_label, override) => {
      const fetchDetails = vi.fn();

      await expect(
        createUserEntry(
          'user-uuid-1',
          { ...clientInput, media: { ...clientInput.media, ...override } },
          { fetchDetails },
        ),
      ).rejects.toBeInstanceOf(EntryValidationError);
      expect(fetchDetails).not.toHaveBeenCalled();
      expect(transactionMock).not.toHaveBeenCalled();
    });

    it('maps PostgreSQL unique violation (23505) to EntryConflictError', async () => {
      transactionMock.mockRejectedValueOnce(
        new Error('duplicate key', { cause: { code: '23505' } }),
      );

      await expect(
        createUserEntry('user-uuid-1', clientInput, {
          fetchDetails: vi.fn().mockResolvedValue(trustedDetails),
        }),
      ).rejects.toBeInstanceOf(EntryConflictError);
    });
  });
});
