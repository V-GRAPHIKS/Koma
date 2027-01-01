/**
 * Moves what was saved from AniList to TMDB (anime) and MangaUpdates (manga).
 * Entries keep their status, progress, score, review and dates. Only shows what
 * it would do, unless it is run with --apply:
 *
 *   npx tsx scripts/convert-anilist-titles.ts [--apply]
 *
 * Needs migration 0012. Safe to run again.
 */
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });
config({ path: '.env', quiet: true });

type Target = ['anime' | 'movie' | 'manga', string];

/** Matched by hand. The seasons of an anime are one title on TMDB. */
const TARGETS: Readonly<Record<string, Target>> = {
  '9989': ['anime', '39434'],
  '15039': ['movie', '255413'],
  '97940': ['anime', '73223'],
  '195604': ['anime', '73223'],
  '189123': ['anime', '207347'],
  '206814': ['anime', '312359'],
  '813': ['anime', '12971'],
  '226': ['anime', '42671'],
  '191656': ['anime', '283938'],
  '205909': ['anime', '320909'],
  '20849': ['anime', '62773'],
  '20': ['anime', '46260'],
  '1735': ['anime', '31910'],
  '21': ['anime', '37854'],
  '212888': ['anime', '324502'],
  '204011': ['anime', '297903'],
  '151807': ['anime', '127532'],
  '154587': ['anime', '209867'],
  '219548': ['anime', '341099'],
  '171630': ['anime', '241709'],
  '161645': ['anime', '220542'],
  '20605': ['anime', '61374'],
  '86871': ['manga', '52498143239'],
  '53390': ['manga', '23393951235'],
  '30002': ['manga', '51239621230'],
  '105778': ['manga', '75336092483'],
  '87216': ['manga', '36271319846'],
  '34632': ['manga', '21944750964'],
  '108365': ['manga', '38283916597'],
  '85944': ['manga', '35718515533'],
  '101517': ['manga', '23801312094'],
  '184992': ['manga', '20880568405'],
  '183429': ['manga', '33888602613'],
  '30013': ['manga', '55099564912'],
  '74347': ['manga', '30535847369'],
  '95126': ['manga', '19676188564'],
  '105398': ['manga', '15180124327'],
  '38788': ['manga', '12674139988'],
  '30249': ['manga', '19514130132'],
  '63327': ['manga', '26272522291'],
  '30656': ['manga', '62774509478'],
  '118402': ['manga', '61409983508'],
  '219856': ['manga', '18647341579'],
  '168770': ['manga', '8428379832'],
  '205630': ['manga', '21705620871'],
};

async function main() {
  const { and, eq, max, notInArray, sql } = await import('drizzle-orm');
  const { db } = await import('@/db');
  const { mediaItems, userEntries } = await import('@/db/schema');
  const { fetchMediaDetails } = await import('@/lib/media/media-details');
  const shouldApply = process.argv.includes('--apply');
  // As text, so that a simulation also runs before the migration.
  const source = sql<string>`${mediaItems.source}::text`;

  const saved = await db
    .select({
      id: mediaItems.id,
      externalId: mediaItems.externalId,
      type: mediaItems.type,
      title: mediaItems.title,
      progress: max(userEntries.progress),
      entries: sql<number>`count(${userEntries.id})::int`,
    })
    .from(mediaItems)
    .leftJoin(userEntries, eq(userEntries.mediaItemId, mediaItems.id))
    .where(sql`${source} = 'anilist'`)
    .groupBy(mediaItems.id)
    .orderBy(mediaItems.type, mediaItems.title);
  console.log(
    `${saved.length} títulos do AniList (${shouldApply ? 'a converter' : 'simulação'}).`,
  );

  for (const item of saved) {
    const name = `${item.title} [${item.entries} guardados]`;
    const target = TARGETS[item.externalId];
    if (!target) {
      console.log(`  FICA, só sem capa: ${name}`);
      if (shouldApply) {
        await db
          .update(mediaItems)
          .set({ posterUrl: null })
          .where(eq(mediaItems.id, item.id));
      }
      continue;
    }

    const [kind, externalId] = target;
    const isManga = kind === 'manga';
    const type = isManga ? 'book' : kind;
    const newSource = isManga ? 'mangaupdates' : 'tmdb';
    const details = await fetchMediaDetails(
      type,
      externalId,
      'en',
      isManga ? 'mangaupdates' : undefined,
    );
    if (isManga) {
      // MangaUpdates asks for calm.
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    if (!details) {
      console.log(`  SEM FICHA, fica como está: ${name}`);
      continue;
    }

    const total =
      type === 'movie'
        ? 1
        : details.episodeCount === null
          ? null
          : Math.max(details.episodeCount, item.progress ?? 0);
    const values = {
      source: newSource,
      externalId,
      type,
      // Their main title is often the Japanese one: keep the one people saved.
      title: isManga ? item.title : details.title,
      posterUrl: details.posterUrl,
      releaseYear: details.releaseYear,
      totalEpisodes: total,
    } as const;

    const [existing] = await db
      .select({ id: mediaItems.id })
      .from(mediaItems)
      .where(
        and(
          sql`${source} = ${newSource}`,
          eq(mediaItems.type, type),
          eq(mediaItems.externalId, externalId),
        ),
      )
      .limit(1);
    console.log(
      `  ${name} -> ${details.title}, ${details.releaseYear ?? 's/ ano'}, ${total ?? '?'} (${kind} ${externalId})${details.posterUrl ? '' : ' SEM CAPA'}${existing ? ' JÁ EXISTE' : ''}`,
    );
    if (!shouldApply) {
      continue;
    }
    if (!existing) {
      await db.update(mediaItems).set(values).where(eq(mediaItems.id, item.id));
      continue;
    }

    // Another season became this title already. Whoever has both keeps both:
    // which one to delete is not for a script to decide.
    const owners = db
      .select({ userId: userEntries.userId })
      .from(userEntries)
      .where(eq(userEntries.mediaItemId, existing.id));
    await db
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
  }
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
