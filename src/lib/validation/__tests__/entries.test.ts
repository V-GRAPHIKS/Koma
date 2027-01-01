import { describe, expect, it } from 'vitest';
import {
  createEntrySchema,
  entryIdSchema,
  listEntriesQuerySchema,
  mediaReferenceSchema,
  updateEntrySchema,
} from '../entries';

const validMedia = {
  externalId: '154587',
  source: 'tmdb' as const,
  type: 'anime' as const,
};

describe('entries validation schemas', () => {
  describe('mediaReferenceSchema', () => {
    it('trims the id and drops any title data sent by the client', () => {
      expect(
        mediaReferenceSchema.parse({
          externalId: ' 27205 ',
          source: 'tmdb',
          type: 'movie',
          title: 'Forged title',
          posterUrl: 'https://example.com/forged.jpg',
          totalEpisodes: 1,
        }),
      ).toEqual({ externalId: '27205', source: 'tmdb', type: 'movie' });
    });

    it.each(['', '0', 'abc', '../movie/1', '1?language=pt', '1'.repeat(13)])(
      'rejects the external id %j',
      (externalId) => {
        expect(
          mediaReferenceSchema.safeParse({ ...validMedia, externalId }).success,
        ).toBe(false);
      },
    );
  });

  describe('createEntrySchema', () => {
    it('rejects a type that does not belong to the source', () => {
      for (const media of [
        { externalId: '1', source: 'openlibrary', type: 'anime' },
        { externalId: '1', source: 'mangaupdates', type: 'movie' },
        { externalId: '1', source: 'mangaupdates', type: 'anime' },
      ]) {
        expect(createEntrySchema.safeParse({ media }).success).toBe(false);
      }
    });

    it('applies defaults and normalizes blank review to null', () => {
      const parsed = createEntrySchema.parse({
        media: validMedia,
        review: '   ',
      });

      expect(parsed).toEqual({
        media: validMedia,
        status: 'planned',
        progress: 0,
        score: null,
        review: null,
      });
    });

    it('trims non-empty review and validates score/progress boundaries', () => {
      const parsed = createEntrySchema.parse({
        media: validMedia,
        status: 'watching',
        progress: 12,
        score: 9,
        review: '  Excelente ritmo.  ',
      });

      expect(parsed.review).toBe('Excelente ritmo.');
      expect(parsed.score).toBe(9);
      expect(parsed.progress).toBe(12);

      expect(
        createEntrySchema.safeParse({ media: validMedia, progress: -1 }).success,
      ).toBe(false);
      expect(
        createEntrySchema.safeParse({ media: validMedia, score: 0 }).success,
      ).toBe(false);
      expect(
        createEntrySchema.safeParse({ media: validMedia, score: 11 }).success,
      ).toBe(false);
      expect(
        createEntrySchema.safeParse({
          media: validMedia,
          review: 'a'.repeat(2001),
        }).success,
      ).toBe(false);
    });
  });

  describe('updateEntrySchema', () => {
    it('rejects empty payloads', () => {
      const result = updateEntrySchema.safeParse({});
      expect(result.success).toBe(false);
    });

    it('accepts partial updates including clearing score or normalizing blank review', () => {
      expect(updateEntrySchema.parse({ score: null })).toEqual({ score: null });
      expect(updateEntrySchema.parse({ review: '   ' })).toEqual({
        review: null,
      });
      expect(
        updateEntrySchema.parse({ status: 'completed', progress: 28 }),
      ).toEqual({
        status: 'completed',
        progress: 28,
      });
    });

    it('accepts starring a title on its own, but only as true or false', () => {
      expect(updateEntrySchema.parse({ isFavorite: true })).toEqual({
        isFavorite: true,
      });
      expect(updateEntrySchema.safeParse({ isFavorite: 'yes' }).success).toBe(
        false,
      );
    });

    it('rejects invalid score and negative progress', () => {
      expect(updateEntrySchema.safeParse({ score: 11 }).success).toBe(false);
      expect(updateEntrySchema.safeParse({ progress: -1 }).success).toBe(false);
      expect(updateEntrySchema.safeParse({ progress: 1.5 }).success).toBe(false);
    });
  });

  describe('listEntriesQuerySchema', () => {
    it('applies defaults when query params are null or omitted', () => {
      const parsed = listEntriesQuerySchema.parse({
        status: null,
        type: null,
        sort: null,
        order: null,
        limit: null,
        cursor: null,
      });

      expect(parsed).toEqual({
        status: undefined,
        type: undefined,
        sort: 'updated_at',
        order: 'desc',
        limit: 24,
        cursor: undefined,
      });
    });

    it('parses valid filters, sort, limit, and UUID cursor', () => {
      const cursor = '550e8400-e29b-41d4-a716-446655440000';
      const parsed = listEntriesQuerySchema.parse({
        status: 'watching',
        type: 'anime',
        sort: 'score',
        order: 'asc',
        limit: '50',
        cursor,
      });

      expect(parsed).toEqual({
        status: 'watching',
        type: 'anime',
        sort: 'score',
        order: 'asc',
        limit: 50,
        cursor,
      });
    });

    it('rejects invalid limit, sort, order, and cursor', () => {
      expect(listEntriesQuerySchema.safeParse({ limit: '0' }).success).toBe(
        false,
      );
      expect(listEntriesQuerySchema.safeParse({ limit: '101' }).success).toBe(
        false,
      );
      expect(listEntriesQuerySchema.safeParse({ limit: '12.5' }).success).toBe(
        false,
      );
      expect(listEntriesQuerySchema.safeParse({ limit: '' }).success).toBe(
        false,
      );
      expect(
        listEntriesQuerySchema.safeParse({ sort: 'created_at' }).success,
      ).toBe(false);
      expect(
        listEntriesQuerySchema.safeParse({ cursor: 'not-a-uuid' }).success,
      ).toBe(false);
    });
  });

  describe('entryIdSchema', () => {
    it('validates UUID format', () => {
      expect(
        entryIdSchema.safeParse('550e8400-e29b-41d4-a716-446655440000').success,
      ).toBe(true);
      expect(entryIdSchema.safeParse('12345').success).toBe(false);
    });
  });
});
