import type { CSSProperties } from 'react';
import { isManga } from '@/lib/books/manga';
import type { CoverPalette } from '@/lib/books/cover-palette';
import {
  getSpineText,
  type SpineBook,
  type SpineSize,
} from '@/lib/books/spine-layout';
import type { UnifiedMediaItem } from '@/types/media';
import { getCoverUrl } from './use-cover-palette';

/** What the shelf needs from a search result or from a library entry. */
export type ShelfBook = Pick<
  UnifiedMediaItem,
  | 'externalId'
  | 'source'
  | 'type'
  | 'title'
  | 'posterUrl'
  | 'releaseYear'
  | 'totalEpisodes'
> & { author?: string | null };

export function toSpineBook(book: ShelfBook): SpineBook {
  return {
    externalId: book.externalId,
    title: book.title,
    author: book.author ?? null,
    // Chapters say nothing about how thick a volume is.
    pages: isManga(book) ? null : book.totalEpisodes,
  };
}

export function getBookVariables(
  book: ShelfBook,
  palette: CoverPalette,
  hasCover: boolean,
): CSSProperties {
  return {
    '--book-bg': palette.background,
    '--book-ink': palette.ink,
    '--book-accent': palette.accent,
    '--book-focus': `${palette.focusX}% ${palette.focusY}%`,
    '--book-cover':
      hasCover && book.posterUrl
        ? `url("${getCoverUrl(book.posterUrl, 128)}")`
        : 'none',
  } as CSSProperties;
}

/** The printed side of a spine, the same on the shelf and on the open book. */
export function SpineFace({
  book,
  size,
  hasRibbon = false,
  hasStar = false,
}: {
  book: ShelfBook;
  size: SpineSize;
  hasRibbon?: boolean;
  hasStar?: boolean;
}) {
  const text = getSpineText(toSpineBook(book), size, { hasRibbon, hasStar });

  return (
    <span className="book-spine-face" style={{ ...size }} aria-hidden="true">
      <span className="book-spine-art" />
      <span className="book-spine-rule" style={{ top: size.height * 0.032 }} />
      <span
        className="book-spine-text"
        style={{
          top: text.titleTop,
          height: text.titleLength,
          right: hasRibbon ? 10 : 0,
        }}
      >
        <span
          className={`book-spine-title book-font-${text.font}`}
          style={{ fontSize: text.fontSize }}
        >
          {text.lines.map((line, index) => (
            <span key={index} className="block">
              {line}
            </span>
          ))}
        </span>
      </span>
      <span
        className="book-spine-text"
        style={{ top: text.authorTop, height: text.authorLength }}
      >
        <span className="book-spine-author" style={{ fontSize: text.authorSize }}>
          {text.author}
        </span>
      </span>
      <span className="book-spine-light" />
    </span>
  );
}
