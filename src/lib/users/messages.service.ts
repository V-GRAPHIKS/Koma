import { and, count, desc, eq, isNull, lt, sql } from 'drizzle-orm';
import { db } from '@/db';
import { friendships, messages, users } from '@/db/schema';
import { noBlockBetween } from '@/lib/users/blocks.service';
import { getFriendshipStatus } from '@/lib/users/friends.service';
import {
  findPublicUserByUsername,
  UserNotFoundError,
} from '@/lib/users/profile.service';
import type {
  ConversationDTO,
  MessageDTO,
  MessageThreadDTO,
  PublicUserProfileDTO,
} from '@/types/media';

const THREAD_PAGE_SIZE = 50;

export class NotFriendsError extends Error {
  constructor() {
    super('Só podes enviar mensagens a amigos.');
    this.name = 'NotFriendsError';
  }
}

/** Written like the pair index, so both directions use it. */
function betweenUsers(userId: string, otherId: string) {
  return sql`least(${messages.senderId}, ${messages.recipientId}) = least(${userId}::uuid, ${otherId}::uuid) and greatest(${messages.senderId}, ${messages.recipientId}) = greatest(${userId}::uuid, ${otherId}::uuid)`;
}

/** Nobody has a conversation with themselves. */
async function findOtherUser(
  viewerId: string,
  username: string,
): Promise<PublicUserProfileDTO> {
  const other = await findPublicUserByUsername(username);
  if (!other || other.id === viewerId) {
    throw new UserNotFoundError();
  }
  return other;
}

function toMessageDTO(
  row: { id: number; senderId: string; body: string; createdAt: Date },
  viewerId: string,
): MessageDTO {
  return {
    id: row.id,
    isMine: row.senderId === viewerId,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Every friend plus anyone with older messages, most recent first. A block
 * hides the conversation from both people until it is undone.
 */
export async function listConversations(
  viewerId: string,
): Promise<ConversationDTO[]> {
  const rows = await db.execute<{
    name: string;
    username: string;
    avatar_url: string | null;
    message_id: string | number | null;
    sender_id: string;
    body: string;
    created_at: string | Date;
    unread: number;
  }>(sql`
    with partners as (
      select case when requester_id = ${viewerId}::uuid then addressee_id else requester_id end as id
      from ${friendships}
      where accepted_at is not null
        and (requester_id = ${viewerId}::uuid or addressee_id = ${viewerId}::uuid)
      union
      select recipient_id from ${messages} where sender_id = ${viewerId}::uuid
      union
      select sender_id from ${messages} where recipient_id = ${viewerId}::uuid
    )
    select u.name, u.username, u.avatar_url,
      last.id as message_id, last.sender_id, last.body, last.created_at,
      (
        select count(*)::int from ${messages} m
        where m.recipient_id = ${viewerId}::uuid and m.sender_id = u.id and m.read_at is null
      ) as unread
    from partners p
    join ${users} u on u.id = p.id
    left join lateral (
      select m.id, m.sender_id, m.body, m.created_at
      from ${messages} m
      where least(m.sender_id, m.recipient_id) = least(u.id, ${viewerId}::uuid)
        and greatest(m.sender_id, m.recipient_id) = greatest(u.id, ${viewerId}::uuid)
      order by m.id desc
      limit 1
    ) last on true
    where ${noBlockBetween(sql`u.id`, sql`${viewerId}::uuid`)}
    order by last.id desc nulls last, lower(u.name), u.username
  `);

  return Array.from(rows, (row) => ({
    user: {
      name: row.name,
      username: row.username,
      avatarUrl: row.avatar_url,
    },
    lastMessage:
      row.message_id === null
        ? null
        : toMessageDTO(
            {
              id: Number(row.message_id),
              senderId: row.sender_id,
              body: row.body,
              createdAt: new Date(row.created_at),
            },
            viewerId,
          ),
    unreadCount: row.unread,
  }));
}

export async function getMessageThread(
  viewerId: string,
  username: string,
  before?: number,
): Promise<MessageThreadDTO> {
  const other = await findOtherUser(viewerId, username);
  const [rows, status] = await Promise.all([
    db
      .select({
        id: messages.id,
        senderId: messages.senderId,
        body: messages.body,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(
        and(
          betweenUsers(viewerId, other.id),
          before === undefined ? undefined : lt(messages.id, before),
        ),
      )
      .orderBy(desc(messages.id))
      .limit(THREAD_PAGE_SIZE + 1),
    getFriendshipStatus(viewerId, other.id),
  ]);

  return {
    user: {
      name: other.name,
      username: other.username,
      avatarUrl: other.avatarUrl,
    },
    canSend: status === 'friends',
    messages: rows
      .slice(0, THREAD_PAGE_SIZE)
      .reverse()
      .map((row) => toMessageDTO(row, viewerId)),
    hasMore: rows.length > THREAD_PAGE_SIZE,
  };
}

export async function sendMessage(
  viewerId: string,
  username: string,
  body: string,
): Promise<MessageDTO> {
  const other = await findOtherUser(viewerId, username);
  if ((await getFriendshipStatus(viewerId, other.id)) !== 'friends') {
    throw new NotFriendsError();
  }

  const [row] = await db
    .insert(messages)
    .values({ senderId: viewerId, recipientId: other.id, body })
    .returning({
      id: messages.id,
      senderId: messages.senderId,
      body: messages.body,
      createdAt: messages.createdAt,
    });
  if (!row) {
    throw new Error('Message was not stored.');
  }
  return toMessageDTO(row, viewerId);
}

/** Marks what `username` sent to the viewer as read. */
export async function markThreadRead(
  viewerId: string,
  username: string,
): Promise<void> {
  const other = await findOtherUser(viewerId, username);
  await db
    .update(messages)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(messages.recipientId, viewerId),
        eq(messages.senderId, other.id),
        isNull(messages.readAt),
      ),
    );
}

export async function countUnreadMessages(viewerId: string): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(messages)
    .where(
      and(
        eq(messages.recipientId, viewerId),
        isNull(messages.readAt),
        noBlockBetween(messages.senderId, messages.recipientId),
      ),
    );
  return row?.total ?? 0;
}
