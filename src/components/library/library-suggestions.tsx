import Image from 'next/image';
import { pickRotationSet } from '@/components/home/use-reload-rotation';
import { useI18n } from '@/components/providers/preferences-provider';
import type { UnifiedMediaItem } from '@/types/media';
import { buildMediaKey } from './media-search-bar';

const SET_SIZE = 7;
const POOL_SIZE = 24;

const CARD_WIDTH =
  'w-[calc((100%-1rem)/2)] sm:w-[calc((100%-3rem)/4)] xl:w-[calc((100%-6rem)/7)]';

export function countSuggestionSets(poolLength: number): number {
  return Math.ceil(Math.min(poolLength, POOL_SIZE) / SET_SIZE);
}

/**
 * Popular titles to start an empty library with one click. `setIndex` is null
 * until the set for this page load is known.
 */
export function LibrarySuggestions({
  pool,
  setIndex,
  addingKeys,
  onAdd,
}: {
  pool: readonly UnifiedMediaItem[];
  setIndex: number | null;
  addingKeys: ReadonlySet<string>;
  onAdd: (item: UnifiedMediaItem) => void;
}) {
  const { t } = useI18n();

  if (pool.length === 0) {
    return null;
  }

  const items =
    setIndex === null
      ? null
      : pickRotationSet(pool.slice(0, POOL_SIZE), setIndex, SET_SIZE);

  return (
    <ul
      aria-busy={items === null}
      className="mt-8 flex w-full max-w-[1200px] flex-wrap justify-center gap-x-4 gap-y-6"
    >
      {items === null
        ? Array.from({ length: SET_SIZE }, (_, index) => (
            <li
              key={index}
              aria-hidden="true"
              className={`flex flex-col gap-2 ${CARD_WIDTH}`}
            >
              <div className="velvet-shimmer aspect-[2/3] rounded-xl border border-line" />
              <div className="velvet-shimmer h-9 rounded-md" />
              <div className="velvet-shimmer h-11 rounded-xl" />
            </li>
          ))
        : null}
      {items?.map((item) => {
        const key = buildMediaKey(item.source, item.externalId, item.type);
        const isAdding = addingKeys.has(key);
        return (
          <li
            key={key}
            className={`flex min-w-0 flex-col gap-2 text-left ${CARD_WIDTH}`}
          >
            <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-line bg-elevated">
              {item.posterUrl ? (
                <Image
                  src={item.posterUrl}
                  alt=""
                  fill
                  sizes="(min-width: 1280px) 160px, (min-width: 640px) 25vw, 45vw"
                  className="object-cover"
                />
              ) : null}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">
                {item.title}
              </p>
              <p className="truncate text-xs text-ink-muted">
                {t.common.formats[item.type]}
                {item.releaseYear ? ` · ${item.releaseYear}` : ''}
              </p>
            </div>
            <button
              type="button"
              disabled={isAdding}
              onClick={() => onAdd(item)}
              aria-label={`${t.library.search.add}: ${item.title}`}
              className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-line-strong bg-elevated text-sm font-semibold text-ink transition hover:border-accent-bright/60 hover:bg-subtle disabled:cursor-wait disabled:opacity-60"
            >
              {isAdding ? t.library.search.saving : t.library.search.add}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
