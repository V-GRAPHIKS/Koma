import { z } from 'zod';
import { BOOKS_IN_LIBRARY } from '@/lib/books/library-support';
import { LIBRARY_SECTIONS } from '@/lib/entries/library-sections';
import { GAMES_IN_LIBRARY } from '@/lib/games/library-support';
import type { MediaSource, MediaType } from '@/types/media';

const MEDIA_SOURCES = [
  'tmdb',
  'openlibrary',
  'mangaupdates',
  'steam',
  'igdb',
] as const;
const MEDIA_TYPES = [
  'movie',
  'tv',
  'anime',
  ...(BOOKS_IN_LIBRARY ? (['book'] as const) : []),
  ...(GAMES_IN_LIBRARY ? (['game'] as const) : []),
] as const;
const ENTRY_STATUSES = ['watching', 'completed', 'planned', 'dropped'] as const;
const ENTRY_SORT_FIELDS = ['status', 'updated_at', 'score', 'title'] as const;
const ENTRY_SORT_ORDERS = ['asc', 'desc'] as const;

const SOURCES_BY_TYPE: Record<MediaType, readonly MediaSource[]> = {
  movie: ['tmdb'],
  tv: ['tmdb'],
  anime: ['tmdb'],
  // MangaUpdates for manga.
  book: ['openlibrary', 'mangaupdates'],
  // Steam for games saved before the catalogue came from IGDB.
  game: ['igdb', 'steam'],
};

export const mediaSourceSchema = z.enum(MEDIA_SOURCES, {
  error: 'A fonte deve ser "tmdb", "openlibrary", "mangaupdates", "steam" ou "igdb".',
});

export const mediaTypeSchema = z.enum(MEDIA_TYPES, {
  error: 'O tipo deve ser "movie", "tv", "anime", "book" ou "game".',
});

export const entryStatusSchema = z.enum(ENTRY_STATUSES, {
  error: 'O estado deve ser "watching", "completed", "planned" ou "dropped".',
});

const normalizedReviewSchema = z
  .string({
    error: 'A review deve ser uma string.',
  })
  .trim()
  .max(2000, 'A review não pode exceder 2000 caracteres.')
  .transform((value) => (value.length === 0 ? null : value));

/** Identifies one title. Its data always comes from TMDB, Open Library, MangaUpdates, IGDB or Steam. */
export const mediaReferenceSchema = z.object({
  externalId: z
    .string({
      error: 'O campo "externalId" é obrigatório.',
    })
    .trim()
    .regex(
      /^[1-9]\d{0,11}$/,
      'O campo "externalId" deve ser um identificador numérico.',
    ),
  source: mediaSourceSchema,
  type: mediaTypeSchema,
});

export const createEntrySchema = z.object({
  media: mediaReferenceSchema.refine(
    ({ source, type }) => SOURCES_BY_TYPE[type].includes(source),
    {
      path: ['type'],
      error: 'O tipo não corresponde à fonte indicada.',
    },
  ),
  status: entryStatusSchema.default('planned'),
  progress: z
    .number({
      error: 'O progresso deve ser um número inteiro igual ou superior a 0.',
    })
    .int('O progresso deve ser um número inteiro.')
    .min(0, 'O progresso não pode ser negativo.')
    .default(0),
  score: z
    .number({
      error: 'A classificação deve ser um número inteiro entre 1 e 10.',
    })
    .int('A classificação deve ser um número inteiro.')
    .min(1, 'A classificação mínima é 1.')
    .max(10, 'A classificação máxima é 10.')
    .nullable()
    .optional()
    .default(null),
  review: normalizedReviewSchema.nullable().optional().default(null),
});

export const updateEntrySchema = z
  .object({
    status: entryStatusSchema.optional(),
    progress: z
      .number({
        error: 'O progresso deve ser um número inteiro igual ou superior a 0.',
      })
      .int('O progresso deve ser um número inteiro.')
      .min(0, 'O progresso não pode ser negativo.')
      .optional(),
    score: z
      .number({
        error: 'A classificação deve ser um número inteiro entre 1 e 10.',
      })
      .int('A classificação deve ser um número inteiro.')
      .min(1, 'A classificação mínima é 1.')
      .max(10, 'A classificação máxima é 10.')
      .nullable()
      .optional(),
    review: normalizedReviewSchema.nullable().optional(),
    isFavorite: z
      .boolean({ error: 'O campo "isFavorite" deve ser verdadeiro ou falso.' })
      .optional(),
  })
  .refine(
    (value) =>
      value.status !== undefined ||
      value.progress !== undefined ||
      value.score !== undefined ||
      value.review !== undefined ||
      value.isFavorite !== undefined,
    {
      error: 'Pelo menos um campo deve ser fornecido para atualização.',
    },
  );

const nullableToUndefined = (value: unknown): unknown =>
  value === null || value === undefined ? undefined : value;

const listEntriesLimitSchema = z.preprocess(
  (value) => {
    if (value === null || value === undefined) {
      return undefined;
    }

    if (typeof value === 'number') {
      return value;
    }

    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.length === 0) {
        return value;
      }

      if (/^[+-]?\d+$/.test(trimmed)) {
        return Number(trimmed);
      }

      return value;
    }

    return value;
  },
  z
    .number({
      error: 'O parâmetro "limit" deve ser um número inteiro entre 1 e 100.',
    })
    .int('O parâmetro "limit" deve ser um número inteiro.')
    .min(1, 'O parâmetro "limit" deve ser no mínimo 1.')
    .max(100, 'O parâmetro "limit" deve ser no máximo 100.')
    .default(24),
);

export const entryIdSchema = z.uuid('ID de entrada inválido.');

export const listEntriesQuerySchema = z.object({
  status: z.preprocess(nullableToUndefined, entryStatusSchema.optional()),
  type: z.preprocess(nullableToUndefined, mediaTypeSchema.optional()),
  section: z.preprocess(
    nullableToUndefined,
    z
      .enum(LIBRARY_SECTIONS, {
        error:
          'O parâmetro "section" deve ser "entertainment", "games" ou "books".',
      })
      .optional(),
  ),
  sort: z.preprocess(
    nullableToUndefined,
    z
      .enum(ENTRY_SORT_FIELDS, {
        error: 'O parâmetro "sort" deve ser "status", "updated_at", "score" ou "title".',
      })
      .default('updated_at'),
  ),
  order: z.preprocess(
    nullableToUndefined,
    z
      .enum(ENTRY_SORT_ORDERS, {
        error: 'O parâmetro "order" deve ser "asc" ou "desc".',
      })
      .default('desc'),
  ),
  limit: listEntriesLimitSchema,
  cursor: z.preprocess(
    nullableToUndefined,
    z.uuid('O parâmetro "cursor" deve ser um UUID válido.').optional(),
  ),
  /**
   * With sort "status": where the cursor was when its page was read. The user
   * may have moved it to another group since, and the rest would be skipped.
   */
  cursorStatus: z.preprocess(nullableToUndefined, entryStatusSchema.optional()),
  cursorUpdatedAt: z.preprocess(
    nullableToUndefined,
    z.iso
      .datetime('O parâmetro "cursorUpdatedAt" deve ser uma data ISO válida.')
      .optional(),
  ),
});

export type MediaReferenceInput = z.infer<typeof mediaReferenceSchema>;
export type CreateEntryInput = z.infer<typeof createEntrySchema>;
export type UpdateEntryInput = z.infer<typeof updateEntrySchema>;
export type ListEntriesQueryInput = z.infer<typeof listEntriesQuerySchema>;
