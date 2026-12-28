import type { ShelfBook } from './spine-face';
import { getCoverUrl } from './use-cover-palette';

/** The cover of a book, or its title on plain colour when there is none. */
export function BookCover({
  book,
  hasCover,
  className = '',
}: {
  book: ShelfBook;
  hasCover: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`book-gloss block overflow-hidden bg-[var(--book-bg)] bg-cover bg-center text-[color:var(--book-ink)] ${className}`}
      style={
        hasCover && book.posterUrl
          ? { backgroundImage: `url("${getCoverUrl(book.posterUrl, 320)}")` }
          : undefined
      }
    >
      {hasCover ? null : (
        <span className="flex h-full flex-col justify-between p-[9%] text-center">
          <span className="book-font-serif line-clamp-6 text-balance break-words text-[clamp(13px,1.6vw,26px)] font-bold leading-tight">
            {book.title}
          </span>
          <span className="line-clamp-2 text-xs font-semibold">
            {book.author}
          </span>
        </span>
      )}
    </span>
  );
}
