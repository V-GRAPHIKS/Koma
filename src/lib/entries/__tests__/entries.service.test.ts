import { afterEach, describe, expect, it, vi } from 'vitest';

const { transactionMock, getDetailsMock } = vi.hoisted(() => ({
  transactionMock: vi.fn(),
  getDetailsMock: vi.fn(),
}));

vi.mock('@/db', () => ({
  db: {
    transaction: transactionMock,
  },
}));

vi.mock('@/lib/media/media-details.service', () => ({
  getCachedMediaDetails: getDetailsMock,
}));

import { mediaItems } from '@/db/schema';
import {
  createUserEntry,
  EntryConflictError,
  EntryMediaNotFoundError,
  EntryMediaUnavailableError,
  EntryValidationError,
  isPgUniqueViolation,
  resolveCreateProgress,
  resolveEntryUpdate,
  serializeUserEntry,
} from '../entries.service';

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
          favoritedAt: new Date('2026-01-20T09:00:00.000Z'),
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
          author: null,
        },
      });

      expect(dto).toEqual({
        id: 'entry-1',
        status: 'watching',
        progress: 5,
        score: 8,
        review: 'Muito bom.',
        isFavorite: true,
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
          author: null,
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
    const now = new Date('2026-02-01T10:00:00.000Z');
    const input = {
      media: { externalId: '1396', source: 'tmdb', type: 'tv' },
      status: 'completed',
      progress: 0,
      score: 10,
      review: null,
    } as const;
    const details = {
      title: 'Breaking Bad',
      posterUrl: 'https://image.tmdb.org/t/p/w500/bb.jpg',
      releaseYear: 2008,
      episodeCount: 62,
    };
    const savedMedia = {
      id: 'media-uuid-1',
      ...input.media,
      title: 'Breaking Bad',
      posterUrl: 'https://image.tmdb.org/t/p/w500/bb.jpg',
      releaseYear: 2008,
      totalEpisodes: 62,
      updatedAt: now,
    };

    /** Runs the transaction against a fake holding at most one title. */
    function mockTransaction(existingMedia: object[] = []) {
      const mediaUpsert = vi.fn();
      const mediaUpdate = vi.fn();
      const entryInsert = vi.fn();

      transactionMock.mockImplementationOnce(async (callback) =>
        callback({
          select: () => ({
            from: () => ({
              where: () => ({ limit: async () => existingMedia }),
            }),
          }),
          insert: (table: unknown) => ({
            values: (values: object) => {
              if (table === mediaItems) {
                mediaUpsert(values);
                return {
                  onConflictDoUpdate: ({ set }: { set: object }) => {
                    mediaUpdate(set);
                    return {
                      returning: async () => [
                        { id: 'media-uuid-1', ...values, updatedAt: now },
                      ],
                    };
                  },
                };
              }
              entryInsert(values);
              return {
                returning: async () => [
                  { id: 'entry-uuid-1', ...values, updatedAt: now },
                ],
              };
            },
          }),
        }),
      );

      return { mediaUpsert, mediaUpdate, entryInsert };
    }

    it('saves the title data of the provider, not of the request', async () => {
      getDetailsMock.mockResolvedValueOnce(details);
      const { mediaUpsert, mediaUpdate, entryInsert } = mockTransaction();
      const forged = {
        ...input,
        media: {
          ...input.media,
          title: 'Forged title',
          posterUrl: 'https://example.com/forged.jpg',
          totalEpisodes: 1,
        },
      };

      const result = await createUserEntry('user-uuid-1', forged);

      const trusted = {
        author: null,
        title: 'Breaking Bad',
        posterUrl: 'https://image.tmdb.org/t/p/w500/bb.jpg',
        releaseYear: 2008,
        totalEpisodes: 62,
      };
      expect(getDetailsMock).toHaveBeenCalledWith('tv', '1396', 'en');
      expect(mediaUpsert).toHaveBeenCalledWith({ ...input.media, ...trusted });
      expect(mediaUpdate).toHaveBeenCalledWith({
        ...trusted,
        updatedAt: expect.any(Date),
      });
      expect(entryInsert).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'completed', progress: 62 }),
      );
      expect(result.media).toMatchObject(trusted);
    });

    it('counts a movie as one episode', async () => {
      getDetailsMock.mockResolvedValueOnce({ ...details, episodeCount: null });
      const { mediaUpsert } = mockTransaction();

      await createUserEntry('user-uuid-1', {
        ...input,
        media: { externalId: '27205', source: 'tmdb', type: 'movie' },
      });

      expect(mediaUpsert).toHaveBeenCalledWith(
        expect.objectContaining({ totalEpisodes: 1 }),
      );
    });

    it('refuses titles the provider does not know', async () => {
      getDetailsMock.mockResolvedValueOnce(null);

      await expect(
        createUserEntry('user-uuid-1', input),
      ).rejects.toBeInstanceOf(EntryMediaNotFoundError);
      expect(transactionMock).not.toHaveBeenCalled();
    });

    it('uses the saved title untouched when the provider fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      getDetailsMock.mockRejectedValueOnce(new Error('HTTP 500'));
      const { mediaUpsert, entryInsert } = mockTransaction([savedMedia]);

      const result = await createUserEntry('user-uuid-1', input);

      expect(mediaUpsert).not.toHaveBeenCalled();
      expect(entryInsert).toHaveBeenCalledWith(
        expect.objectContaining({ mediaItemId: 'media-uuid-1', progress: 62 }),
      );
      expect(result.media.title).toBe('Breaking Bad');
    });

    it('fails when the provider is down and nobody saved the title', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      getDetailsMock.mockRejectedValueOnce(new Error('HTTP 500'));
      const { entryInsert } = mockTransaction();

      await expect(
        createUserEntry('user-uuid-1', input),
      ).rejects.toBeInstanceOf(EntryMediaUnavailableError);
      expect(entryInsert).not.toHaveBeenCalled();
    });

    it('maps PostgreSQL unique violation (23505) to EntryConflictError', async () => {
      getDetailsMock.mockResolvedValueOnce(details);
      transactionMock.mockRejectedValueOnce(
        new Error('duplicate key', { cause: { code: '23505' } }),
      );

      await expect(
        createUserEntry('user-uuid-1', input),
      ).rejects.toBeInstanceOf(EntryConflictError);
    });
  });
});
