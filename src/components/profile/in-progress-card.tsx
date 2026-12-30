'use client';

import { useI18n } from '@/components/providers/preferences-provider';
import { useLocalizedEntries } from '@/components/shared/use-localized-titles';
import { PosterImage } from '@/components/shared/poster-image';
import { isManga } from '@/lib/books/manga';
import type { UserEntryDTO } from '@/types/media';

function InProgressTitle({ entry }: { entry: UserEntryDTO }) {
  const { t } = useI18n();
  const { media, progress } = entry;
  const total = media.totalEpisodes;
  // A film or a game is either finished or not: there is nothing to count.
  const isSingle = media.type === 'movie' || media.type === 'game';
  const unit = isManga(media)
    ? t.books.chaptersShort
    : media.type === 'book'
      ? t.books.pagesShort
      : t.library.card.episodesShort;
  const status =
    media.type === 'game'
      ? t.common.statuses.playing
      : media.type === 'book'
        ? t.common.statuses.reading
        : t.common.statuses.watching;

  return (
    <li className="@container min-w-0">
      {/* Beside the cover when fewer titles leave more room. */}
      <div className="flex min-w-0 flex-col gap-1.5 @[11rem]:flex-row @[11rem]:items-center @[11rem]:gap-3">
        <div className="relative aspect-[2/3] w-13 shrink-0 overflow-hidden rounded-lg bg-elevated">
          <PosterImage
            src={media.posterUrl}
            alt=""
            fill
            sizes="52px"
            className="object-cover"
            seed={media.externalId}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-status-watching">{status}</p>
          <p
            title={media.title}
            className="truncate text-sm font-bold text-ink"
          >
            {media.title}
          </p>
          {isSingle ? (
            <p className="text-xs tabular-nums text-ink-secondary">
              {media.releaseYear}
            </p>
          ) : (
            <p className="truncate text-xs tabular-nums text-ink-secondary">
              {total ? `${progress}/${total}` : progress} {unit}
            </p>
          )}
          {!isSingle && total ? (
            <div
              aria-hidden="true"
              className="mt-1 h-1 overflow-hidden rounded-full bg-elevated"
            >
              <div
                className="h-full rounded-full bg-status-watching"
                style={{ width: `${Math.min(100, (progress / total) * 100)}%` }}
              />
            </div>
          ) : null}
        </div>
      </div>
    </li>
  );
}

/** One title to watch, one to read and one to play, over the profile photo. */
export function InProgressCard({
  entries: savedEntries,
}: {
  entries: UserEntryDTO[];
}) {
  const entries = useLocalizedEntries(savedEntries);
  const { t } = useI18n();
  return (
    <section
      aria-label={t.publicProfile.stats.inProgress}
      className="w-full min-w-0 rounded-2xl border border-line-strong bg-canvas/80 p-3 shadow-xl backdrop-blur-md lg:w-[22rem] lg:self-end"
    >
      <h2 className="flex items-center gap-2 font-display text-sm font-bold text-ink">
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full bg-status-watching"
        />
        {t.publicProfile.stats.inProgress}
      </h2>
      <ul className="mt-2 grid auto-cols-fr grid-flow-col gap-3">
        {entries.map((entry) => (
          <InProgressTitle key={entry.id} entry={entry} />
        ))}
      </ul>
    </section>
  );
}
