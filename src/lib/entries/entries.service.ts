import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { db } from '@/db';
import {
  mediaItems,
  userEntries,
  type MediaItemRecord,
  type UserEntryRecord,
} from '@/db/schema';
import {
  SECTION_TYPES,
  type LibraryCountRow,
} from '@/lib/entries/library-sections';
import { STATUS_ORDER } from '@/lib/entries/status-order';
import { getCachedMediaDetails } from '@/lib/media/media-details.service';
import type {
  CreateEntryInput,
  ListEntriesQueryInput,
  MediaReferenceInput,
  UpdateEntryInput,
} from '@/lib/validation/entries';
import type { EntryStatus, SiteSection, UserEntryDTO } from '@/types/media';

export class EntryValidationError extends Error {
  readonly details?: Record<string, string[]>;

  constructor(message: string, details?: Record<string, string[]>) {
    super(message);
    this.name = 'EntryValidationError';
    this.details = details;
  }
}

export class EntryConflictError extends Error {
  constructor(message = 'Esta obra já existe na tua biblioteca.') {
    super(message);
    this.name = 'EntryConflictError';
  }
}

export class EntryNotFoundError extends Error {
  constructor(message = 'Entrada não encontrada.') {
    super(message);
    this.name = 'EntryNotFoundError';
  }
}

export class EntryMediaNotFoundError extends Error {
  constructor(message = 'Título não encontrado.') {
    super(message);
    this.name = 'EntryMediaNotFoundError';
  }
}

export class EntryMediaUnavailableError extends Error {
  constructor(message = 'Não foi possível obter os dados deste título.') {
    super(message);
    this.name = 'EntryMediaUnavailableError';
  }
}

export interface ListEntriesResult {
  items: UserEntryDTO[];
  nextCursor: string | null;
}

export interface EntryWithMediaRow {
  entry: Pick<
    UserEntryRecord,
    | 'id'
    | 'status'
    | 'progress'
    | 'score'
    | 'review'
    | 'favoritedAt'
    | 'updatedAt'
  >;
  media: Pick<
    MediaItemRecord,
    | 'id'
    | 'externalId'
    | 'source'
    | 'type'
    | 'title'
    | 'posterUrl'
    | 'releaseYear'
    | 'totalEpisodes'
  >;
}

export function serializeUserEntry(row: EntryWithMediaRow): UserEntryDTO {
  return {
    id: row.entry.id,
    status: row.entry.status,
    progress: row.entry.progress,
    score: row.entry.score,
    review: row.entry.review,
    isFavorite: row.entry.favoritedAt !== null,
    updatedAt: row.entry.updatedAt.toISOString(),
    media: {
      id: row.media.id,
      externalId: row.media.externalId,
      source: row.media.source,
      type: row.media.type,
      title: row.media.title,
      posterUrl: row.media.posterUrl,
      releaseYear: row.media.releaseYear,
      totalEpisodes: row.media.totalEpisodes,
    },
  };
}

export function isPgUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current !== null && current !== undefined; depth++) {
    if (typeof current === 'object') {
      if ('code' in current && current.code === '23505') {
        return true;
      }
      if ('cause' in current) {
        current = current.cause;
        continue;
      }
    }
    break;
  }

  return false;
}

export function resolveCreateProgress(
  status: EntryStatus,
  progress: number,
  totalEpisodes: number | null,
): number {
  let effectiveProgress = progress;

  if (status === 'completed' && effectiveProgress === 0 && totalEpisodes !== null) {
    effectiveProgress = totalEpisodes;
  }

  if (totalEpisodes !== null && effectiveProgress > totalEpisodes) {
    throw new EntryValidationError(
      'O progresso não pode exceder o total de episódios da obra.',
      {
        progress: [`O progresso máximo para esta obra é ${totalEpisodes}.`],
      },
    );
  }

  return effectiveProgress;
}

export function resolveEntryUpdate(
  existing: Pick<UserEntryRecord, 'status' | 'progress' | 'score' | 'review'>,
  totalEpisodes: number | null,
  input: UpdateEntryInput,
): {
  status: EntryStatus;
  progress: number;
  score: number | null;
  review: string | null;
} {
  let nextStatus: EntryStatus = input.status ?? existing.status;
  let nextProgress: number = input.progress ?? existing.progress;
  const nextScore: number | null =
    input.score !== undefined ? input.score : existing.score;
  const nextReview: string | null =
    input.review !== undefined ? input.review : existing.review;

  if (
    input.status === 'completed' &&
    input.progress === undefined &&
    existing.progress === 0 &&
    totalEpisodes !== null
  ) {
    nextProgress = totalEpisodes;
  }

  if (totalEpisodes !== null && nextProgress > totalEpisodes) {
    throw new EntryValidationError(
      'O progresso não pode exceder o total de episódios da obra.',
      {
        progress: [`O progresso máximo para esta obra é ${totalEpisodes}.`],
      },
    );
  }

  if (
    input.progress !== undefined &&
    input.status === undefined &&
    totalEpisodes !== null &&
    nextProgress === totalEpisodes
  ) {
    nextStatus = 'completed';
  }

  return {
    status: nextStatus,
    progress: nextProgress,
    score: nextScore,
    review: nextReview,
  };
}

/** A position in `STATUS_ORDER`, for the database to sort by. */
const statusRank = sql<number>`CASE ${userEntries.status} ${sql.join(
  STATUS_ORDER.map((status, rank) => sql.raw(`WHEN '${status}' THEN ${rank}`)),
  sql` `,
)} END`;

function buildCursorCondition(
  sort: ListEntriesQueryInput['sort'],
  order: ListEntriesQueryInput['order'],
  cursorRow: {
    id: string;
    status: EntryStatus;
    updatedAt: Date;
    score: number | null;
    title: string;
  },
): SQL | undefined {
  // Always the same groups, with the latest first inside each one.
  if (sort === 'status') {
    const rank = STATUS_ORDER.indexOf(cursorRow.status);
    return or(
      sql`${statusRank} > ${rank}`,
      and(
        eq(userEntries.status, cursorRow.status),
        or(
          lt(userEntries.updatedAt, cursorRow.updatedAt),
          and(
            eq(userEntries.updatedAt, cursorRow.updatedAt),
            lt(userEntries.id, cursorRow.id),
          ),
        ),
      ),
    );
  }

  const compareId =
    order === 'asc'
      ? gt(userEntries.id, cursorRow.id)
      : lt(userEntries.id, cursorRow.id);

  if (sort === 'updated_at') {
    const compareUpdatedAt =
      order === 'asc'
        ? gt(userEntries.updatedAt, cursorRow.updatedAt)
        : lt(userEntries.updatedAt, cursorRow.updatedAt);

    return or(
      compareUpdatedAt,
      and(eq(userEntries.updatedAt, cursorRow.updatedAt), compareId),
    );
  }

  if (sort === 'title') {
    const lowerTitleExpr = sql<string>`lower(${mediaItems.title})`;
    const cursorLowerTitle = cursorRow.title.toLowerCase();
    const compareTitle =
      order === 'asc'
        ? sql`${lowerTitleExpr} > ${cursorLowerTitle}`
        : sql`${lowerTitleExpr} < ${cursorLowerTitle}`;

    return or(
      compareTitle,
      and(sql`${lowerTitleExpr} = ${cursorLowerTitle}`, compareId),
    );
  }

  // sort === 'score' with NULLS LAST for both asc and desc
  if (cursorRow.score === null) {
    return and(isNull(userEntries.score), compareId);
  }

  const compareScore =
    order === 'asc'
      ? gt(userEntries.score, cursorRow.score)
      : lt(userEntries.score, cursorRow.score);

  return or(
    and(isNotNull(userEntries.score), compareScore),
    and(eq(userEntries.score, cursorRow.score), compareId),
    isNull(userEntries.score),
  );
}

function buildOrderBy(
  sort: ListEntriesQueryInput['sort'],
  order: ListEntriesQueryInput['order'],
): SQL[] {
  if (sort === 'status') {
    return [
      sql`${statusRank} ASC`,
      desc(userEntries.updatedAt),
      desc(userEntries.id),
    ];
  }

  const idOrder =
    order === 'asc' ? asc(userEntries.id) : desc(userEntries.id);

  if (sort === 'updated_at') {
    return [
      order === 'asc'
        ? asc(userEntries.updatedAt)
        : desc(userEntries.updatedAt),
      idOrder,
    ];
  }

  if (sort === 'title') {
    return [
      order === 'asc'
        ? sql`lower(${mediaItems.title}) ASC`
        : sql`lower(${mediaItems.title}) DESC`,
      idOrder,
    ];
  }

  return [
    order === 'asc'
      ? sql`${userEntries.score} ASC NULLS LAST`
      : sql`${userEntries.score} DESC NULLS LAST`,
    idOrder,
  ];
}

export async function listUserEntries(
  userId: string,
  query: ListEntriesQueryInput,
): Promise<ListEntriesResult> {
  const conditions: SQL[] = [eq(userEntries.userId, userId)];

  if (query.status) {
    conditions.push(eq(userEntries.status, query.status));
  }

  if (query.type) {
    conditions.push(eq(mediaItems.type, query.type));
  }

  if (query.section) {
    conditions.push(inArray(mediaItems.type, [...SECTION_TYPES[query.section]]));
  }

  if (query.cursor) {
    const [cursorRow] = await db
      .select({
        id: userEntries.id,
        status: userEntries.status,
        updatedAt: userEntries.updatedAt,
        score: userEntries.score,
        title: mediaItems.title,
      })
      .from(userEntries)
      .innerJoin(mediaItems, eq(userEntries.mediaItemId, mediaItems.id))
      .where(
        and(eq(userEntries.id, query.cursor), eq(userEntries.userId, userId)),
      )
      .limit(1);

    if (!cursorRow) {
      throw new EntryValidationError('Cursor de paginação inválido.', {
        cursor: ['O cursor fornecido não corresponde a nenhuma entrada.'],
      });
    }

    const cursorCondition = buildCursorCondition(
      query.sort,
      query.order,
      query.sort === 'status' && query.cursorStatus && query.cursorUpdatedAt
        ? {
            ...cursorRow,
            status: query.cursorStatus,
            updatedAt: new Date(query.cursorUpdatedAt),
          }
        : cursorRow,
    );
    if (cursorCondition) {
      conditions.push(cursorCondition);
    }
  }

  const rows = await db
    .select({
      entry: {
        id: userEntries.id,
        status: userEntries.status,
        progress: userEntries.progress,
        score: userEntries.score,
        review: userEntries.review,
        favoritedAt: userEntries.favoritedAt,
        updatedAt: userEntries.updatedAt,
      },
      media: {
        id: mediaItems.id,
        externalId: mediaItems.externalId,
        source: mediaItems.source,
        type: mediaItems.type,
        title: mediaItems.title,
        posterUrl: mediaItems.posterUrl,
        releaseYear: mediaItems.releaseYear,
        totalEpisodes: mediaItems.totalEpisodes,
      },
    })
    .from(userEntries)
    .innerJoin(mediaItems, eq(userEntries.mediaItemId, mediaItems.id))
    .where(and(...conditions))
    .orderBy(...buildOrderBy(query.sort, query.order))
    .limit(query.limit + 1);

  const hasMore = rows.length > query.limit;
  const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];

  return {
    items: pageRows.map(serializeUserEntry),
    nextCursor: hasMore && lastRow ? lastRow.entry.id : null,
  };
}

/** What the library holds, added up by type and status. */
export async function countLibrary(userId: string): Promise<LibraryCountRow[]> {
  return db
    .select({
      type: mediaItems.type,
      status: userEntries.status,
      count: sql<number>`COUNT(*)::int`,
      // Manga chapters are not pages read. Compared as text, so that it
      // also runs before the database knows the type "book".
      progress: sql<number>`COALESCE(SUM(${userEntries.progress}) FILTER (WHERE ${mediaItems.type}::text <> 'book' OR ${mediaItems.source} = 'openlibrary'), 0)::int`,
      ratedCount: sql<number>`COUNT(${userEntries.score})::int`,
      scoreSum: sql<number>`COALESCE(SUM(${userEntries.score}), 0)::int`,
    })
    .from(userEntries)
    .innerJoin(mediaItems, eq(userEntries.mediaItemId, mediaItems.id))
    .where(eq(userEntries.userId, userId))
    .groupBy(mediaItems.type, userEntries.status);
}

/** Every title in the library, so search can tell what is already saved. */
export async function listSavedMedia(
  userId: string,
): Promise<MediaReferenceInput[]> {
  return db
    .select({
      source: mediaItems.source,
      externalId: mediaItems.externalId,
      type: mediaItems.type,
    })
    .from(userEntries)
    .innerJoin(mediaItems, eq(userEntries.mediaItemId, mediaItems.id))
    .where(eq(userEntries.userId, userId));
}

export async function findUserEntryByMedia(
  userId: string,
  media: MediaReferenceInput,
): Promise<UserEntryDTO | null> {
  const [row] = await db
    .select({ entry: userEntries, media: mediaItems })
    .from(userEntries)
    .innerJoin(mediaItems, eq(userEntries.mediaItemId, mediaItems.id))
    .where(
      and(
        eq(userEntries.userId, userId),
        eq(mediaItems.source, media.source),
        eq(mediaItems.externalId, media.externalId),
        eq(mediaItems.type, media.type),
      ),
    )
    .limit(1);

  return row ? serializeUserEntry(row) : null;
}

/**
 * `media_items` is shared by every user, so its data comes from the provider
 * and never from the request. Resolves to `null` when the provider fails.
 */
async function fetchMediaValues(media: MediaReferenceInput) {
  let details;
  try {
    // Search results are in English too.
    details = await getCachedMediaDetails(
      media.type,
      media.externalId,
      'en',
      // Only books and games come from two catalogues.
      ...(media.type === 'book' || media.type === 'game' ? [media.source] : []),
    );
  } catch (error) {
    console.error(
      '[createUserEntry] Failed to fetch media details:',
      error instanceof Error ? error.name : 'UnknownError',
    );
    return null;
  }

  if (!details) {
    throw new EntryMediaNotFoundError();
  }

  return {
    title: details.title,
    posterUrl: details.posterUrl,
    releaseYear: details.releaseYear,
    totalEpisodes: media.type === 'movie' || media.type === 'game' ? 1 : details.episodeCount,
  };
}

export async function createUserEntry(
  userId: string,
  input: CreateEntryInput,
): Promise<UserEntryDTO> {
  const { externalId, source, type } = input.media;
  const mediaValues = await fetchMediaValues(input.media);

  try {
    return await db.transaction(async (tx) => {
      // Without the provider, a title someone already saved can still be added.
      const [media] = mediaValues
        ? await tx
            .insert(mediaItems)
            .values({ externalId, source, type, ...mediaValues })
            .onConflictDoUpdate({
              target: [
                mediaItems.source,
                mediaItems.externalId,
                mediaItems.type,
              ],
              set: { ...mediaValues, updatedAt: new Date() },
            })
            .returning()
        : await tx
            .select()
            .from(mediaItems)
            .where(
              and(
                eq(mediaItems.source, source),
                eq(mediaItems.externalId, externalId),
                eq(mediaItems.type, type),
              ),
            )
            .limit(1);

      if (!media) {
        throw new EntryMediaUnavailableError();
      }

      const effectiveProgress = resolveCreateProgress(
        input.status,
        input.progress,
        media.totalEpisodes,
      );

      const [insertedEntry] = await tx
        .insert(userEntries)
        .values({
          userId,
          mediaItemId: media.id,
          status: input.status,
          progress: effectiveProgress,
          score: input.score,
          review: input.review,
        })
        .returning();

      if (!insertedEntry) {
        throw new Error('Failed to insert user_entries record.');
      }

      return serializeUserEntry({
        entry: insertedEntry,
        media,
      });
    });
  } catch (error) {
    if (isPgUniqueViolation(error)) {
      throw new EntryConflictError('Esta obra já existe na tua biblioteca.');
    }
    throw error;
  }
}

export async function updateUserEntry(
  userId: string,
  entryId: string,
  input: UpdateEntryInput,
): Promise<UserEntryDTO> {
  const [existing] = await db
    .select({
      entry: userEntries,
      media: mediaItems,
    })
    .from(userEntries)
    .innerJoin(mediaItems, eq(userEntries.mediaItemId, mediaItems.id))
    .where(and(eq(userEntries.id, entryId), eq(userEntries.userId, userId)))
    .limit(1);

  if (!existing) {
    throw new EntryNotFoundError();
  }

  const nextValues = resolveEntryUpdate(
    existing.entry,
    existing.media.totalEpisodes,
    input,
  );

  // Starring a title is not watching it: it keeps its place in the library.
  const changesProgress = Object.keys(input).some(
    (field) => field !== 'isFavorite',
  );

  const [updatedEntry] = await db
    .update(userEntries)
    .set({
      status: nextValues.status,
      progress: nextValues.progress,
      score: nextValues.score,
      review: nextValues.review,
      ...(input.isFavorite === undefined
        ? {}
        : {
            favoritedAt: input.isFavorite
              ? sql`coalesce(${userEntries.favoritedAt}, now())`
              : null,
          }),
      updatedAt: changesProgress ? new Date() : sql`${userEntries.updatedAt}`,
    })
    .where(and(eq(userEntries.id, entryId), eq(userEntries.userId, userId)))
    .returning();

  if (!updatedEntry) {
    throw new EntryNotFoundError();
  }

  return serializeUserEntry({
    entry: updatedEntry,
    media: existing.media,
  });
}

export async function deleteUserEntry(
  userId: string,
  entryId: string,
): Promise<void> {
  const deleted = await db
    .delete(userEntries)
    .where(and(eq(userEntries.id, entryId), eq(userEntries.userId, userId)))
    .returning({ id: userEntries.id });

  if (deleted.length === 0) {
    throw new EntryNotFoundError();
  }
}

/**
 * Empties one section of the library: every title in it, with its score,
 * review and favourite.
 */
export async function deleteSectionEntries(
  userId: string,
  section: SiteSection,
): Promise<void> {
  await db.delete(userEntries).where(
    and(
      eq(userEntries.userId, userId),
      inArray(
        userEntries.mediaItemId,
        db
          .select({ id: mediaItems.id })
          .from(mediaItems)
          .where(inArray(mediaItems.type, [...SECTION_TYPES[section]])),
      ),
    ),
  );
}
