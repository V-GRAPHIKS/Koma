import Image from 'next/image';
import { useI18n } from '@/components/providers/preferences-provider';
import type { UnifiedMediaItem } from '@/types/media';
import { buildMediaKey } from './media-search-bar';

const MAX_SUGGESTIONS = 6;

/** Popular titles to start an empty library with one click. */
export function LibrarySuggestions({
  items,
  addingKeys,
  onAdd,
}: {
  items: readonly UnifiedMediaItem[];
  addingKeys: ReadonlySet<string>;
  onAdd: (item: UnifiedMediaItem) => void;
}) {
  const { t } = useI18n();

  if (items.length === 0) {
    return null;
  }

  return (
    <ul className="mt-8 grid w-full max-w-5xl grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 xl:grid-cols-6">
      {items.slice(0, MAX_SUGGESTIONS).map((item) => {
        const key = buildMediaKey(item.source, item.externalId, item.type);
        const isAdding = addingKeys.has(key);
        return (
          <li key={key} className="flex min-w-0 flex-col gap-2 text-left">
            <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-line bg-elevated">
              {item.posterUrl ? (
                <Image
                  src={item.posterUrl}
                  alt=""
                  fill
                  sizes="(min-width: 1280px) 160px, (min-width: 640px) 30vw, 45vw"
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
