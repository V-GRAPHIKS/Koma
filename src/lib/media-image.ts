/** The widths that TMDB makes of every picture. */
const TMDB_WIDTHS = [92, 154, 185, 342, 500, 780, 1280] as const;
const TMDB_IMAGE = /^https:\/\/image\.tmdb\.org\/t\/p\/(?:w\d+|original)\//;

/** These serve ready-made sizes from a fast CDN of their own. */
const DIRECT_HOSTS = [
  'https://s4.anilist.co/',
  'https://shared.akamai.steamstatic.com/',
  'https://images.igdb.com/',
];

export function isTmdbImage(src: string): boolean {
  return TMDB_IMAGE.test(src);
}

/** Without a size: the loader picks it, and Next.js can tell that it did. */
export function toTmdbOriginal(src: string): string {
  return src.replace(TMDB_IMAGE, 'https://image.tmdb.org/t/p/original/');
}

/** The smallest size TMDB has that fills `width`. */
export function getTmdbImage(src: string, width: number): string {
  const size =
    TMDB_WIDTHS.find((candidate) => candidate >= width) ?? TMDB_WIDTHS.at(-1);
  return src.replace(TMDB_IMAGE, `https://image.tmdb.org/t/p/w${size}/`);
}

export function isDirectImage(src: string): boolean {
  return DIRECT_HOSTS.some((host) => src.startsWith(host));
}

/** A lighter version of a cover that is only shown small. */
export function toSmallCover(src: string): string {
  return src.startsWith('https://s4.anilist.co/')
    ? src.replace('/cover/large/', '/cover/medium/')
    : src;
}
