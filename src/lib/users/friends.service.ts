import { and, asc, count, eq, isNull, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { blocks, friendships, users } from '@/db/schema';
import {
  deleteBlock,
  hasBlocked,
  insertBlock,
} from '@/lib/users/blocks.service';
import {
  findPublicUserByUsername,
  UserNotFoundError,
} from '@/lib/users/profile.service';
import type { FriendListsDTO, FriendshipStatus } from '@/types/media';

export class SelfFriendshipError extends Error {
  constructor() {
    super('Não podes fazer isto com a tua própria conta.');
    this.name = 'SelfFriendshipError';
  }
}

function betweenUsers(userId: string, otherId: string) {
  return or(
    and(
      eq(friendships.requesterId, userId),
      eq(friendships.addresseeId, otherId),
    ),
    and(
      eq(friendships.requesterId, otherId),
      eq(friendships.addresseeId, userId),
    ),
  );
}

function toStatus(
  row: { requesterId: string; acceptedAt: Date | null },
  viewerId: string,
): Exclude<FriendshipStatus, 'none' | 'blocked'> {
  if (row.acceptedAt) {
    return 'friends';
  }
  return row.requesterId === viewerId ? 'outgoing' : 'incoming';
}

export async function resolveOtherUserId(
  viewerId: string,
  username: string,
): Promise<string> {
  const other = await findPublicUserByUsername(username);
  if (!other) {
    throw new UserNotFoundError();
  }
  if (other.id === viewerId) {
    throw new SelfFriendshipError();
  }
  return other.id;
}

export async function getFriendshipStatus(
  viewerId: string,
  otherId: string,
): Promise<FriendshipStatus> {
  const [row] = await db
    .select({
      requesterId: friendships.requesterId,
      acceptedAt: friendships.acceptedAt,
    })
    .from(friendships)
    .where(betweenUsers(viewerId, otherId))
    .limit(1);

  if (row) {
    return toStatus(row, viewerId);
  }
  return (await hasBlocked(viewerId, otherId)) ? 'blocked' : 'none';
}

/** Friends, pending requests in both directions and blocked people, by name. */
export async function listFriends(viewerId: string): Promise<FriendListsDTO> {
  const friendRows = db
    .select({
      requesterId: friendships.requesterId,
      acceptedAt: friendships.acceptedAt,
      name: users.name,
      username: users.username,
      avatarUrl: users.avatarUrl,
    })
    .from(friendships)
    .innerJoin(
      users,
      sql`${users.id} = case when ${friendships.requesterId} = ${viewerId} then ${friendships.addresseeId} else ${friendships.requesterId} end`,
    )
    .where(
      or(
        eq(friendships.requesterId, viewerId),
        eq(friendships.addresseeId, viewerId),
      ),
    )
    .orderBy(asc(sql`lower(${users.name})`), asc(users.username));

  const blockedRows = db
    .select({
      name: users.name,
      username: users.username,
      avatarUrl: users.avatarUrl,
    })
    .from(blocks)
    .innerJoin(users, eq(users.id, blocks.blockedId))
    .where(eq(blocks.blockerId, viewerId))
    .orderBy(asc(sql`lower(${users.name})`), asc(users.username));

  const [rows, blocked] = await Promise.all([friendRows, blockedRows]);
  const lists: FriendListsDTO = {
    friends: [],
    incoming: [],
    outgoing: [],
    blocked,
  };
  for (const row of rows) {
    lists[toStatus(row, viewerId)].push({
      name: row.name,
      username: row.username,
      avatarUrl: row.avatarUrl,
    });
  }
  return lists;
}

/** Requests received and not answered yet. */
export async function countFriendRequests(viewerId: string): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(friendships)
    .where(
      and(eq(friendships.addresseeId, viewerId), isNull(friendships.acceptedAt)),
    );
  return row?.total ?? 0;
}

/** Sends a request, or accepts the one the other person already sent. */
export async function addFriend(
  viewerId: string,
  username: string,
): Promise<FriendshipStatus> {
  const otherId = await resolveOtherUserId(viewerId, username);

  const accepted = await db
    .update(friendships)
    .set({ acceptedAt: new Date() })
    .where(
      and(
        eq(friendships.requesterId, otherId),
        eq(friendships.addresseeId, viewerId),
        isNull(friendships.acceptedAt),
      ),
    )
    .returning({ id: friendships.id });
  if (accepted.length > 0) {
    return 'friends';
  }

  // Looks like a missing profile, so nobody learns that they were blocked.
  if (await hasBlocked(otherId, viewerId)) {
    throw new UserNotFoundError();
  }
  if (await hasBlocked(viewerId, otherId)) {
    return 'blocked';
  }

  // The unique pair index keeps repeated or simultaneous requests to one row.
  await db
    .insert(friendships)
    .values({ requesterId: viewerId, addresseeId: otherId })
    .onConflictDoNothing();

  return getFriendshipStatus(viewerId, otherId);
}

/** Unfriends, cancels a sent request or declines a received one. */
export async function removeFriend(
  viewerId: string,
  username: string,
): Promise<FriendshipStatus> {
  const otherId = await resolveOtherUserId(viewerId, username);
  await db.delete(friendships).where(betweenUsers(viewerId, otherId));
  return 'none';
}

export async function blockUser(
  viewerId: string,
  username: string,
): Promise<FriendshipStatus> {
  await insertBlock(viewerId, await resolveOtherUserId(viewerId, username));
  return 'blocked';
}

export async function unblockUser(
  viewerId: string,
  username: string,
): Promise<FriendshipStatus> {
  await deleteBlock(viewerId, await resolveOtherUserId(viewerId, username));
  return 'none';
}
