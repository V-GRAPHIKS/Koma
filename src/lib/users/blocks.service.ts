import { and, eq, or, sql, type SQLWrapper } from 'drizzle-orm';
import { db } from '@/db';
import { blocks, friendships } from '@/db/schema';

/** SQL condition: neither of the two people blocked the other. */
export function noBlockBetween(userId: SQLWrapper, otherId: SQLWrapper) {
  return sql`not exists (
    select 1 from ${blocks} b
    where (b.blocker_id = ${userId} and b.blocked_id = ${otherId})
       or (b.blocker_id = ${otherId} and b.blocked_id = ${userId})
  )`;
}

export async function hasBlocked(
  blockerId: string,
  blockedId: string,
): Promise<boolean> {
  const rows = await db
    .select({ blockerId: blocks.blockerId })
    .from(blocks)
    .where(
      and(eq(blocks.blockerId, blockerId), eq(blocks.blockedId, blockedId)),
    )
    .limit(1);
  return rows.length > 0;
}

/** Also ends the friendship, or any pending request, between the two. */
export async function insertBlock(
  blockerId: string,
  blockedId: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .insert(blocks)
      .values({ blockerId, blockedId })
      .onConflictDoNothing();
    await tx
      .delete(friendships)
      .where(
        or(
          and(
            eq(friendships.requesterId, blockerId),
            eq(friendships.addresseeId, blockedId),
          ),
          and(
            eq(friendships.requesterId, blockedId),
            eq(friendships.addresseeId, blockerId),
          ),
        ),
      );
  });
}

export async function deleteBlock(
  blockerId: string,
  blockedId: string,
): Promise<void> {
  await db
    .delete(blocks)
    .where(
      and(eq(blocks.blockerId, blockerId), eq(blocks.blockedId, blockedId)),
    );
}
