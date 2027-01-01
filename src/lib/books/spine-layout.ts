/** Everything about a spine that depends on the book and not on its cover. */

export interface SpineBook {
  externalId: string;
  title: string;
  author: string | null;
  pages: number | null;
}

export type SpineFont = 'serif' | 'display' | 'condensed' | 'sans';

export interface SpineSize {
  width: number;
  height: number;
}

export interface SpineText {
  lines: string[];
  font: SpineFont;
  fontSize: number;
  titleTop: number;
  titleLength: number;
  author: string;
  authorSize: number;
  authorTop: number;
  authorLength: number;
}

const DEFAULT_PAGES = 300;
const FONTS: readonly SpineFont[] = ['serif', 'display', 'condensed', 'sans'];
/** Average letter width, in ems, rounded up so that a title never spills. */
const LETTER_WIDTH: Record<SpineFont, number> = {
  serif: 0.56,
  display: 0.8,
  condensed: 0.52,
  sans: 0.6,
};
const TWO_LINES_FROM = 18;
const MAX_TITLE_LENGTH = 44;
const WIDE_LETTER = /[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]/;
/** Share of the spine taken by the piece of the cover at its foot. */
export const SPINE_ART_SHARE = 0.27;

export function hashText(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Thickness follows the pages; the height only varies from book to book. */
export function getSpineSize(book: SpineBook, viewport: number): SpineSize {
  const pages = Math.min(book.pages ?? DEFAULT_PAGES, 1000);
  const isPhone = viewport < 560;
  const isWide = viewport > 1200;
  const height = 246 + (hashText(book.externalId) % 11) * 5;
  return {
    width: Math.round(
      (27 + pages * 0.062) * (isWide ? 1.16 : isPhone ? 0.88 : 1),
    ),
    height: Math.round(height * (isWide ? 1.22 : isPhone ? 0.84 : 1)),
  };
}

/** Room for the name of a group on the plank, and the space after it. */
export const SHELF_TAG_WIDTH = 140;
const GROUP_GAP = 34;

/**
 * Space before a new group of books. A group of one thin book is narrower than
 * its own name, so the next group waits until that name ends.
 */
export function getGroupGap(rowWidth: number, lastTagLeft: number): number {
  return Math.max(GROUP_GAP, lastTagLeft + SHELF_TAG_WIDTH - rowWidth);
}

/** "Dune: Part One (Special edition)" is just "Dune" on a spine. */
export function getSpineTitle(title: string): string {
  const main = title
    .replace(/\s*[([].*$/, '')
    .split(/\s*[:;]\s+|\s+[–—]\s+/)[0]
    .trim();
  const text = main || title.trim();
  return text.length > MAX_TITLE_LENGTH
    ? `${text.slice(0, MAX_TITLE_LENGTH - 1).trimEnd()}…`
    : text;
}

export function getAuthorSurname(author: string | null): string {
  const words = (author ?? '').split(',')[0].trim().split(/\s+/);
  const last = words.pop() ?? '';
  // "Kurt Vonnegut Jr." is filed under Vonnegut.
  return /^(jr|sr|ii|iii|iv)\.?$/i.test(last) ? (words.pop() ?? last) : last;
}

/** Width in ems. Chinese, Japanese and Korean letters fill a whole one. */
function measureEms(text: string, letterWidth: number): number {
  return Array.from(text).reduce(
    (total, letter) =>
      total + (WIDE_LETTER.test(letter) || letter === '―' ? 1.05 : letterWidth),
    0,
  );
}

function splitTitle(title: string): string[] {
  const words = title.split(' ');
  let best = [title];
  let bestLength = title.length;
  for (let index = 1; index < words.length; index++) {
    const lines = [
      words.slice(0, index).join(' '),
      words.slice(index).join(' '),
    ];
    const longest = Math.max(lines[0].length, lines[1].length);
    if (longest < bestLength) {
      best = lines;
      bestLength = longest;
    }
  }
  return best;
}

export function getSpineText(
  book: SpineBook,
  { width, height }: SpineSize,
  options: { hasRibbon?: boolean; hasStar?: boolean } = {},
): SpineText {
  const font = FONTS[hashText(book.title) % FONTS.length];
  const title = getSpineTitle(book.title);
  const lines =
    title.length >= TWO_LINES_FROM && width > 30 ? splitTitle(title) : [title];
  const longest = Math.max(
    ...lines.map((line) => measureEms(line, LETTER_WIDTH[font])),
    1,
  );

  const titleTop = height * 0.06 + (options.hasStar ? 16 : 0);
  const authorLength = height * 0.19;
  const titleLength =
    height * (1 - SPINE_ART_SHARE) - titleTop - authorLength - height * 0.02;
  const usableWidth = width - (options.hasRibbon ? 18 : 10);
  const author = getAuthorSurname(book.author);

  return {
    lines,
    font,
    fontSize: Math.min(
      titleLength / longest,
      usableWidth * (lines.length > 1 ? 0.4 : 0.7),
    ),
    titleTop,
    titleLength,
    author,
    authorSize: Math.min(
      width * 0.3,
      18,
      authorLength / Math.max(measureEms(author, 0.62), 1),
    ),
    authorTop: titleTop + titleLength + height * 0.01,
    authorLength,
  };
}

/** Full rows, end to end: the widths stretch a little to leave no gap. */
export function packFullShelves<T>(
  items: readonly T[],
  getWidth: (item: T) => number,
  shelfWidth: number,
  shelves: number,
): { item: T; width: number }[][] {
  const total = items.reduce((sum, item) => sum + getWidth(item), 0);
  // Never fewer books than needed for shelves that look full.
  const count = Math.max(
    1,
    Math.min(shelves, Math.round(total / shelfWidth) || 1),
  );
  const target = Math.min(shelfWidth, total / count);

  const rows: T[][] = [];
  let index = 0;
  for (let row = 0; row < count; row++) {
    const current: T[] = [];
    let used = 0;
    while (
      index < items.length &&
      (current.length === 0 || used + getWidth(items[index]) / 2 <= target)
    ) {
      used += getWidth(items[index]);
      current.push(items[index]);
      index += 1;
    }
    if (current.length > 0) {
      rows.push(current);
    }
  }

  return rows.map((row) => {
    const rowWidth = row.reduce((sum, item) => sum + getWidth(item), 0);
    // A few books are not blown up to fill a wide shelf.
    const scale = Math.min(1.35, shelfWidth / rowWidth);
    let used = 0;
    return row.map((item, position) => {
      const isLast = position === row.length - 1;
      const width =
        isLast && scale < 1.35
          ? shelfWidth - used
          : Math.round(getWidth(item) * scale);
      used += width;
      return { item, width };
    });
  });
}
