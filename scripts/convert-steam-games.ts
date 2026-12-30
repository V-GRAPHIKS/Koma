/**
 * Moves the games that were saved from Steam to the IGDB catalogue, so that a
 * search finds them as already saved. Entries keep their score, review and
 * dates. Only shows what it would do, unless it is run with --apply:
 *
 *   npx tsx scripts/convert-steam-games.ts [--apply]
 *
 * Needs migration 0011. Safe to run again.
 */
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });
config({ path: '.env', quiet: true });

async function main() {
  const { and, eq, notInArray, sql } = await import('drizzle-orm');
  const { db } = await import('@/db');
  const { mediaItems, userEntries } = await import('@/db/schema');
  const { PS4_CLASSICS } = await import('@/lib/games/classics');
  const { fetchGames, fetchIdsBySteamId } = await import('@/lib/games/igdb');
  const shouldApply = process.argv.includes('--apply');

  const saved = await db
    .select({
      id: mediaItems.id,
      steamId: mediaItems.externalId,
      title: mediaItems.title,
    })
    .from(mediaItems)
    .where(and(eq(mediaItems.source, 'steam'), eq(mediaItems.type, 'game')));

  const igdbIds = await fetchIdsBySteamId(saved.map((game) => game.steamId));
  for (const { id, steamId } of PS4_CLASSICS) {
    igdbIds.set(steamId, id);
  }
  const wanted = saved.flatMap((game) => igdbIds.get(game.steamId) ?? []);
  const games = new Map(
    (await fetchGames([...new Set(wanted)])).map((game) => [game.id, game]),
  );

  console.log(
    `${saved.length} jogos da Steam guardados (${shouldApply ? 'a converter' : 'simulação'}).`,
  );
  for (const item of saved) {
    const game = games.get(igdbIds.get(item.steamId) ?? '');
    if (!game) {
      console.log(`  fica na Steam: ${item.title} (${item.steamId})`);
      continue;
    }
    console.log(
      `  ${item.title} (${item.steamId}) -> ${game.title}, ${game.releaseYear ?? 's/ ano'} (${game.id})`,
    );
    if (!shouldApply) {
      continue;
    }

    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: mediaItems.id })
        .from(mediaItems)
        .where(
          and(
            eq(mediaItems.source, 'igdb'),
            eq(mediaItems.type, 'game'),
            eq(mediaItems.externalId, game.id),
          ),
        )
        .limit(1);
      if (!existing) {
        await tx
          .update(mediaItems)
          .set({
            source: 'igdb',
            externalId: game.id,
            title: game.title,
            posterUrl: game.coverUrl,
            releaseYear: game.releaseYear,
          })
          .where(eq(mediaItems.id, item.id));
        return;
      }

      // Someone saved it from IGDB meanwhile. Whoever has both keeps both:
      // which one to delete is not for a script to decide.
      const owners = tx
        .select({ userId: userEntries.userId })
        .from(userEntries)
        .where(eq(userEntries.mediaItemId, existing.id));
      await tx
        .update(userEntries)
        .set({
          mediaItemId: existing.id,
          // Moving an entry is not a change made by its owner.
          updatedAt: sql`${userEntries.updatedAt}`,
        })
        .where(
          and(
            eq(userEntries.mediaItemId, item.id),
            notInArray(userEntries.userId, owners),
          ),
        );
    });
  }
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
