'use client';

import { DisplayCarousel } from '@/components/books/display-carousel';
import { FilmCaseFront, FilmCaseSpine } from '@/components/library/film-case';
import { useI18n } from '@/components/providers/preferences-provider';
import { useLocalizedTitles } from '@/components/shared/use-localized-titles';
import { getFilmCoverId } from '@/lib/media/film-cover';
import type { UnifiedMediaItem } from '@/types/media';

/** A row of cases, like the ones of the games and the books. */
export function FilmRow({
  title,
  subtitle,
  items,
  openId,
  onOpen,
}: {
  title: string;
  subtitle: string;
  items: readonly UnifiedMediaItem[];
  /** The one open in 3D, whose place stays empty. */
  openId: string | null;
  onOpen: (item: UnifiedMediaItem) => void;
}) {
  const { t } = useI18n();
  const localized = useLocalizedTitles(items);
  if (localized.length === 0) {
    return null;
  }

  return (
    <div className="mb-4 sm:mb-6">
      <div className="px-1.5 sm:px-16">
        <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          {title}
        </h2>
        <p className="mt-1.5 text-sm text-ink-secondary">{subtitle}</p>
      </div>
      <DisplayCarousel
        label={title}
        previousLabel={t.landing.rows.previousAria}
        nextLabel={t.landing.rows.nextAria}
      >
        {localized.map((item) => {
          const coverId = getFilmCoverId(item);
          return (
            <li key={coverId} className="book-display">
              <button
                type="button"
                onClick={() => onOpen(item)}
                aria-label={`${t.games.openAriaPrefix} ${item.title}`}
                className="book-display-button game-display-button"
              >
                <span aria-hidden="true" className="book-display-light" />
                <span
                  data-cover={coverId}
                  data-out={openId === coverId || undefined}
                  className="book-display-lift"
                >
                  <span className="game-case-model">
                    <FilmCaseFront media={item} />
                    <FilmCaseSpine media={item} />
                  </span>
                </span>
                <span aria-hidden="true" className="book-display-caption">
                  <strong className="block truncate text-sm font-semibold text-ink">
                    {item.title}
                  </strong>
                  <span className="block truncate text-xs text-ink-secondary">
                    {[t.common.formats[item.type], item.releaseYear]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </DisplayCarousel>
    </div>
  );
}
