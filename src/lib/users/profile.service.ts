import { and, asc, desc, eq, isNotNull, lte, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { friendships, mediaItems, userEntries, users } from '@/db/schema';
import {
  listUserEntries,
  serializeUserEntry,
  type EntryWithMediaRow,
} from '@/lib/entries/entries.service';
import { isManga } from '@/lib/books/manga';
import { hasBlocked, noBlockBetween } from '@/lib/users/blocks.service';
import type { ListEntriesQueryInput } from '@/lib/validation/entries';
import type {
  EntryStatus,
  MediaSource,
  MediaType,
  PublicProfileResponse,
  PublicUserProfileDTO,
  ScoreDistributionItem,
  StatCoversDTO,
  UserEntryDTO,
  UserProfileStatsDTO,
  UserSearchResultDTO,
} from '@/types/media';

/** Keeps the profile light when someone stars a whole library. */
const MAX_PROFILE_HIGHLIGHTS = 100;

/** How many covers go next to each number. */
const STAT_COVERS = 4;

export class UserNotFoundError extends Error {
  constructor(message = 'Perfil de utilizador não encontrado.') {
    super(message);
    this.name = 'UserNotFoundError';
  }
}

/** The viewer may see who this is, but not the library. */
export class PrivateProfileError extends Error {
  constructor(readonly profile: PublicUserProfileDTO) {
    super('Este perfil é privado.');
    this.name = 'PrivateProfileError';
  }
}

interface GlobalTotalsRow {
  totalEntries: number;
  ratedCount: number;
  scoreSum?: number;
  averageScore: string | number | null;
}

interface StatusCountRow {
  status: EntryStatus;
  count: number;
}

interface TypeCountRow {
  type: MediaType;
  source: MediaSource;
  count: number;
  completed: number;
  progress: number;
}

interface ScoreCountRow {
  score: number | null;
  count: number;
}

const ALL_STATUSES: readonly EntryStatus[] = [
  'watching',
  'completed',
  'planned',
  'dropped',
];

const ALL_MEDIA_TYPES: readonly MediaType[] = [
  'movie',
  'tv',
  'anime',
  'book',
  'game',
];

const SCORE_BUCKETS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export function normalizeAverageScore(
  rawAverage: string | number | null | undefined,
  ratedCount: number,
): number | null {
  if (ratedCount <= 0 || rawAverage === null || rawAverage === undefined) {
    return null;
  }

  const parsed =
    typeof rawAverage === 'number' ? rawAverage : Number(rawAverage);

  if (!Number.isFinite(parsed)) {
    return null;
  }

  return Math.round(parsed * 100) / 100;
}

export function buildUserProfileStatsDTO(params: {
  totalsRow?: GlobalTotalsRow;
  statusRows: readonly StatusCountRow[];
  typeRows: readonly TypeCountRow[];
  scoreRows: readonly ScoreCountRow[];
}): UserProfileStatsDTO {
  const totalEntries = Number(params.totalsRow?.totalEntries ?? 0);
  const ratedCount = Number(params.totalsRow?.ratedCount ?? 0);
  const scoreSum = Number(params.totalsRow?.scoreSum ?? 0);
  const averageScore = normalizeAverageScore(
    params.totalsRow?.averageScore,
    ratedCount,
  );

  const byStatus: Record<EntryStatus, number> = {
    watching: 0,
    completed: 0,
    planned: 0,
    dropped: 0,
  };

  for (const row of params.statusRows) {
    if (ALL_STATUSES.includes(row.status)) {
      byStatus[row.status] = Number(row.count);
    }
  }

  const byType: Record<MediaType, number> = {
    movie: 0,
    tv: 0,
    anime: 0,
    book: 0,
    game: 0,
  };

  let totalMoviesWatched = 0;
  let totalEpisodesWatched = 0;
  let totalBooksRead = 0;
  let totalPagesRead = 0;
  let mangaCount = 0;
  let totalMangaRead = 0;
  let totalChaptersRead = 0;
  let totalGamesPlayed = 0;
  for (const row of params.typeRows) {
    if (ALL_MEDIA_TYPES.includes(row.type)) {
      byType[row.type] += Number(row.count);
      // A movie keeps its progress when moved back to planned: go by status.
      if (row.type === 'movie') {
        totalMoviesWatched += Number(row.completed);
      } else if (row.type === 'game') {
        totalGamesPlayed += Number(row.completed);
      } else if (isManga(row)) {
        mangaCount += Number(row.count);
        totalMangaRead += Number(row.completed);
        totalChaptersRead += Number(row.progress);
      } else if (row.type === 'book') {
        totalBooksRead += Number(row.completed);
        totalPagesRead += Number(row.progress);
      } else {
        totalEpisodesWatched += Number(row.progress);
      }
    }
  }

  const scoreMap = new Map<number, number>();
  for (const row of params.scoreRows) {
    if (row.score !== null && row.score >= 1 && row.score <= 10) {
      scoreMap.set(Number(row.score), Number(row.count));
    }
  }

  const scoreDistribution: ScoreDistributionItem[] = SCORE_BUCKETS.map(
    (score) => ({
      score,
      count: scoreMap.get(score) ?? 0,
    }),
  );

  return {
    totalEntries,
    totalMoviesWatched,
    totalEpisodesWatched,
    totalBooksRead,
    totalPagesRead,
    mangaCount,
    totalMangaRead,
    totalChaptersRead,
    totalGamesPlayed,
    averageScore,
    ratedCount,
    scoreSum,
    byStatus,
    byType,
    scoreDistribution,
  };
}

const USER_SEARCH_LIMIT = 6;
const ACCENTED_CHARS = 'áàâãäåéèêëíìîïóòôõöúùûüçñ';
const PLAIN_CHARS = 'aaaaaaeeeeiiiiooooouuuucn';

/**
 * Finds people by any part of the username or by the start of any word of the
 * name, ignoring case and accents. Exact usernames come first. Leaves out
 * people who blocked the viewer or were blocked by them.
 */
export async function searchPublicUsers(
  query: string,
  viewerId: string | null,
): Promise<UserSearchResultDTO[]> {
  const term = query
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (!term) {
    return [];
  }

  // `strpos` takes the term literally, so "_" and "%" are not wildcards.
  const usernamePosition = sql`strpos(lower(${users.username}), ${term})`;
  const plainName = sql`translate(lower(${users.name}), ${ACCENTED_CHARS}, ${PLAIN_CHARS})`;

  return db
    .select({
      name: users.name,
      username: users.username,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .where(
      and(
        sql`(${usernamePosition} > 0 or strpos(' ' || ${plainName}, ${` ${term}`}) > 0)`,
        viewerId === null
          ? undefined
          : noBlockBetween(users.id, sql`${viewerId}::uuid`),
      ),
    )
    .orderBy(
      sql`case when lower(${users.username}) = ${term} then 0 when ${usernamePosition} = 1 then 1 else 2 end`,
      asc(users.username),
    )
    .limit(USER_SEARCH_LIMIT);
}

export async function findPublicUserByUsername(
  username: string,
): Promise<PublicUserProfileDTO | null> {
  const normalizedUsername = username.trim();
  if (!normalizedUsername) {
    return null;
  }

  const [record] = await db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      avatarUrl: users.avatarUrl,
      coverUrl: users.coverUrl,
      coverPosition: users.coverPosition,
      bio: users.bio,
      isPrivate: users.isPrivate,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(sql`lower(${users.username}) = lower(${normalizedUsername})`)
    .limit(1);

  if (!record) {
    return null;
  }

  return {
    id: record.id,
    name: record.name,
    username: record.username,
    avatarUrl: record.avatarUrl,
    coverUrl: record.coverUrl,
    coverPosition: record.coverPosition,
    bio: record.bio,
    isPrivate: record.isPrivate,
    createdAt: record.createdAt.toISOString(),
  };
}

export async function getUserProfileStats(
  userId: string,
): Promise<UserProfileStatsDTO> {
  const [totalsRows, statusRows, typeRows, scoreRows] = await Promise.all([
    db
      .select({
        totalEntries: sql<number>`COUNT(*)::int`,
        ratedCount: sql<number>`COUNT(${userEntries.score})::int`,
        scoreSum: sql<number>`COALESCE(SUM(${userEntries.score}), 0)::int`,
        averageScore: sql<string | null>`ROUND(AVG(${userEntries.score})::numeric, 2)`,
      })
      .from(userEntries)
      .where(eq(userEntries.userId, userId)),

    db
      .select({
        status: userEntries.status,
        count: sql<number>`COUNT(*)::int`,
      })
      .from(userEntries)
      .where(eq(userEntries.userId, userId))
      .groupBy(userEntries.status),

    db
      .select({
        type: mediaItems.type,
        source: mediaItems.source,
        count: sql<number>`COUNT(*)::int`,
        completed: sql<number>`(COUNT(*) FILTER (WHERE ${userEntries.status} = 'completed'))::int`,
        progress: sql<number>`COALESCE(SUM(${userEntries.progress}), 0)::int`,
      })
      .from(userEntries)
      .innerJoin(mediaItems, eq(userEntries.mediaItemId, mediaItems.id))
      .where(eq(userEntries.userId, userId))
      .groupBy(mediaItems.type, mediaItems.source),

    db
      .select({
        score: userEntries.score,
        count: sql<number>`COUNT(*)::int`,
      })
      .from(userEntries)
      .where(
        and(eq(userEntries.userId, userId), isNotNull(userEntries.score)),
      )
      .groupBy(userEntries.score)
      .orderBy(asc(userEntries.score)),
  ]);

  return buildUserProfileStatsDTO({
    totalsRow: totalsRows[0],
    statusRows,
    typeRows,
    scoreRows,
  });
}

export interface StatCoverRow {
  externalId: string;
  title: string;
  posterUrl: string | null;
  type: MediaType;
  source: MediaSource;
  status: EntryStatus;
  progress: number;
  score: number | null;
}

/** Puts the titles, latest first, under each number they count for. */
export function groupStatCovers(rows: readonly StatCoverRow[]): StatCoversDTO {
  const pick = (matching: readonly StatCoverRow[]) =>
    matching
      .slice(0, STAT_COVERS)
      .map(({ externalId, title, posterUrl }) => ({
        externalId,
        title,
        posterUrl,
      }));
  const completed = rows.filter(({ status }) => status === 'completed');

  return {
    titles: pick(rows),
    completed: pick(completed),
    movies: pick(completed.filter(({ type }) => type === 'movie')),
    episodes: pick(
      rows.filter(
        ({ type, progress }) =>
          (type === 'tv' || type === 'anime') && progress > 0,
      ),
    ),
    games: pick(completed.filter(({ type }) => type === 'game')),
    books: pick(
      completed.filter((row) => row.type === 'book' && !isManga(row)),
    ),
    manga: pick(completed.filter(isManga)),
    // The best ones; the sort keeps the latest first among equals.
    score: pick(
      rows
        .filter(({ score }) => score !== null)
        .sort((a, b) => (b.score ?? 0) - (a.score ?? 0)),
    ),
  };
}

/** Only for a viewer who may see the library. */
export async function getUserStatCovers(
  userId: string,
): Promise<StatCoversDTO> {
  // The latest of each kind and the best scores are enough for every group.
  const ranked = db.$with('ranked').as(
    db
      .select({
        externalId: mediaItems.externalId,
        title: mediaItems.title,
        posterUrl: mediaItems.posterUrl,
        type: mediaItems.type,
        source: mediaItems.source,
        status: userEntries.status,
        progress: userEntries.progress,
        score: userEntries.score,
        updatedAt: userEntries.updatedAt,
        id: userEntries.id,
        kindRank:
          sql<number>`row_number() over (partition by ${mediaItems.type}, ${mediaItems.source}, ${userEntries.status}, ${userEntries.progress} > 0 order by ${userEntries.updatedAt} desc, ${userEntries.id})`.as(
            'kind_rank',
          ),
        scoreRank:
          sql<number>`row_number() over (order by ${userEntries.score} desc nulls last, ${userEntries.updatedAt} desc, ${userEntries.id})`.as(
            'score_rank',
          ),
      })
      .from(userEntries)
      .innerJoin(mediaItems, eq(userEntries.mediaItemId, mediaItems.id))
      .where(eq(userEntries.userId, userId)),
  );

  const rows = await db
    .with(ranked)
    .select()
    .from(ranked)
    .where(
      or(
        lte(ranked.kindRank, STAT_COVERS),
        lte(ranked.scoreRank, STAT_COVERS),
      ),
    )
    .orderBy(desc(ranked.updatedAt), asc(ranked.id));

  return groupStatCovers(rows);
}

/** The favourites the user chose, first chosen first. */
export async function getUserProfileHighlights(
  userId: string,
  limit = MAX_PROFILE_HIGHLIGHTS,
): Promise<UserEntryDTO[]> {
  const rows: EntryWithMediaRow[] = await db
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
    .where(
      and(eq(userEntries.userId, userId), isNotNull(userEntries.favoritedAt)),
    )
    .orderBy(asc(userEntries.favoritedAt), asc(userEntries.id))
    .limit(limit);

  return rows.map(serializeUserEntry);
}

async function areFriends(userId: string, otherId: string): Promise<boolean> {
  const rows = await db
    .select({ id: friendships.id })
    .from(friendships)
    .where(
      and(
        isNotNull(friendships.acceptedAt),
        or(
          and(
            eq(friendships.requesterId, userId),
            eq(friendships.addresseeId, otherId),
          ),
          and(
            eq(friendships.requesterId, otherId),
            eq(friendships.addresseeId, userId),
          ),
        ),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

/** Throws `PrivateProfileError` when `viewerId` may not see the library. */
export async function getPublicUserProfile(
  username: string,
  query: ListEntriesQueryInput,
  viewerId: string | null,
): Promise<PublicProfileResponse> {
  const profile = await findPublicUserByUsername(username);
  if (!profile) {
    throw new UserNotFoundError();
  }

  if (viewerId !== null && (await hasBlocked(profile.id, viewerId))) {
    throw new UserNotFoundError();
  }

  if (
    profile.isPrivate &&
    viewerId !== profile.id &&
    (viewerId === null || !(await areFriends(viewerId, profile.id)))
  ) {
    throw new PrivateProfileError(profile);
  }

  const [stats, highlights, entries] = await Promise.all([
    getUserProfileStats(profile.id),
    getUserProfileHighlights(profile.id),
    listUserEntries(profile.id, query),
  ]);

  return {
    profile,
    stats,
    highlights,
    entries,
  };
}
