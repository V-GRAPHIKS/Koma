import type { ShelfBook } from './spine-face';
import { useI18n } from '@/components/providers/preferences-provider';
import { getNoCover } from '@/lib/no-cover';
import { isCoverMissing, useLargeCoverUrl } from './use-cover-palette';

/** The cover of a book, or its title on a picture of ours without one. */
export function BookCover({
  book,
  hasCover,
  className = '',
}: {
  book: ShelfBook;
  hasCover: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const coverUrl = useLargeCoverUrl(hasCover ? book.posterUrl : null);
  const isMissing = !hasCover && isCoverMissing(book.posterUrl);
  return (
    <span
      aria-hidden="true"
      className={`book-gloss block overflow-hidden bg-[var(--book-bg)] bg-cover bg-center text-[color:var(--book-ink)] ${className}`}
      style={
        coverUrl
          ? { backgroundImage: `url("${coverUrl}")` }
          : isMissing
            ? {
                backgroundImage: `url("${getNoCover(book.externalId).url}")`,
              }
            : undefined
      }
    >
      {hasCover ? null : (
        <span className="flex h-full flex-col justify-between p-[9%] text-center [text-shadow:0_1px_6px_rgba(0,0,0,0.85)]">
          <span className="book-font-serif line-clamp-6 text-balance break-words text-[clamp(13px,1.6vw,26px)] font-bold leading-tight">
            {book.title}
          </span>
          {isMissing ? (
            <span className="mx-auto rounded-md bg-black/65 px-2 py-1 text-xs font-bold text-white">
              {t.library.card.noPoster}
            </span>
          ) : null}
          <span className="line-clamp-2 text-xs font-semibold">
            {book.author}
          </span>
        </span>
      )}
    </span>
  );
}
