import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { friendships, users } from '@/db/schema';
import {
  findPublicUserByUsername,
  UserNotFoundError,
} from '@/lib/users/profile.service';
import type { FriendListsDTO, FriendshipStatus } from '@/types/media';

export class SelfFriendshipError extends Error {
  constructor() {
    super('Não podes adicionar-te a ti próprio.');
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
): Exclude<FriendshipStatus, 'none'> {
  if (row.acceptedAt) {
    return 'friends';
  }
  return row.requesterId === viewerId ? 'outgoing' : 'incoming';
}

async function resolveOtherUserId(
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

  return row ? toStatus(row, viewerId) : 'none';
}

/** Friends and pending requests of `viewerId`, in both directions, by name. */
export async function listFriends(viewerId: string): Promise<FriendListsDTO> {
  const rows = await db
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

  const lists: FriendListsDTO = { friends: [], incoming: [], outgoing: [] };
  for (const row of rows) {
    lists[toStatus(row, viewerId)].push({
      name: row.name,
      username: row.username,
      avatarUrl: row.avatarUrl,
    });
  }
  return lists;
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
