import { z } from 'zod';
import type { MediaDetailsDTO, UnifiedMediaItem } from '@/types/media';
import type {
  AdapterCandidateItem,
  MediaProviderAdapter,
  SearchProviderOptions,
} from './types';

const OPEN_LIBRARY_URL = 'https://openlibrary.org';
const COVERS_URL = 'https://covers.openlibrary.org/b/id';
/** Open Library is slower than the other providers. */
const TIMEOUT_MS = 8000;
/** A long list, fetched in the background once per hour. */
const NEW_BOOKS_TIMEOUT_MS = 20_000;
const DESCRIPTION_TIMEOUT_MS = 5000;
const MAX_PAGES = 20_000;
const MAX_GENRES = 4;
const WORK_KEY_PATTERN = /^\/works\/OL([1-9]\d{0,11})W$/;
const DOC_FIELDS = [
  'key',
  'title',
  'author_name',
  'first_publish_year',
  'number_of_pages_median',
  'cover_i',
  'readinglog_count',
  'ratings_average',
  'ratings_count',
  'subject',
].join(',');

const docSchema = z.object({
  key: z.string(),
  title: z.string().nullish(),
  author_name: z.array(z.string()).nullish(),
  first_publish_year: z.number().int().nullish(),
  number_of_pages_median: z.number().nullish(),
  cover_i: z.number().int().nullish(),
  readinglog_count: z.number().nullish(),
  ratings_average: z.number().nullish(),
  ratings_count: z.number().nullish(),
  subject: z.array(z.string()).nullish(),
  publish_date: z.array(z.string()).nullish(),
});

type BookDoc = z.infer<typeof docSchema>;

const searchResponseSchema = z.object({ docs: z.array(z.unknown()) });
const trendingResponseSchema = z.object({ works: z.array(z.unknown()) });
const workSchema = z.object({
  description: z.union([z.string(), z.object({ value: z.string() })]).nullish(),
});

/** Subjects are free text with award lists and codes: keep known genres. */
const GENRES: readonly [pattern: RegExp, genre: string][] = [
  [/science[- ]fiction/i, 'Science fiction'],
  [/fantasy/i, 'Fantasy'],
  [/horror/i, 'Horror'],
  [/detective|mystery/i, 'Mystery'],
  [/thriller|suspense/i, 'Thriller'],
  [/romance|love stories/i, 'Romance'],
  [/historical fiction/i, 'Historical fiction'],
  [/manga/i, 'Manga'],
  [/graphic novel|comics|comic books/i, 'Comics'],
  [/poetry/i, 'Poetry'],
  [/biograph|memoir/i, 'Biography'],
  [/philosophy/i, 'Philosophy'],
  [/psychology|self-help/i, 'Psychology'],
  [/young adult/i, 'Young adult'],
  [/classic/i, 'Classics'],
  [/programming|software|computer science/i, 'Programming'],
  [/cook(?:ing|ery|book)|recipes/i, 'Cooking'],
  [/business|economics|finance/i, 'Business'],
  [/mathematics|physics|biology|popular science/i, 'Science'],
  [/\bart\b|design|photography/i, 'Art'],
  [/travel/i, 'Travel'],
  [/religion|spirituality/i, 'Religion'],
  [/children'?s|juvenile|picture books/i, "Children's books"],
  [/\bhistory\b/i, 'History'],
  [/\bfiction\b/i, 'Fiction'],
];

async function fetchJson(
  path: string,
  params: Record<string, string>,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<unknown> {
  const url = new URL(path, OPEN_LIBRARY_URL);
  for (const [name, value] of Object.entries(params)) {
    url.searchParams.set(name, value);
  }

  const timeout = AbortSignal.timeout(timeoutMs);
  const response = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
    signal: externalSignal
      ? AbortSignal.any([externalSignal, timeout])
      : timeout,
  });
  if (!response.ok) {
    throw new Error(
      `Open Library request failed with HTTP ${response.status}.`,
    );
  }
  return response.json();
}

function toDocs(values: readonly unknown[]): BookDoc[] {
  return values.flatMap((value) => {
    const parsed = docSchema.safeParse(value);
    return parsed.success ? [parsed.data] : [];
  });
}

/** Not for shelves that everyone sees. The search still finds these books. */
const HIDDEN_FROM_SHELVES =
  /erotic|yaoi|yuri|hentai|pornograph|sex instruction|explosives|\bnsfw\b/i;

/** Fine on a shelf, but not as the first thing that a visitor sees. */
const HIDDEN_FROM_BANNER =
  /dark romance|smut|spicy|steamy|bondage|\brape\b|sexual abuse|sex crimes|self-mutilation|book_set/i;
const MIN_BANNER_RATINGS = 25;
const MAX_TITLE_LENGTH = 60;

function toShelfDocs(values: readonly unknown[]): BookDoc[] {
  return toDocs(values).filter(
    (doc) =>
      !HIDDEN_FROM_SHELVES.test(
        [doc.title, ...(doc.subject ?? [])].join(' | '),
      ),
  );
}

function toPages(value: number | null | undefined): number | null {
  const pages = Math.round(value ?? 0);
  return pages > 0 && pages <= MAX_PAGES ? pages : null;
}

export function buildBookCoverUrl(coverId: number): string {
  return `${COVERS_URL}/${coverId}-L.jpg`;
}

export function normalizeBook(doc: BookDoc): UnifiedMediaItem | null {
  const externalId = WORK_KEY_PATTERN.exec(doc.key)?.[1];
  const title = doc.title?.trim();
  if (!externalId || !title) {
    return null;
  }

  return {
    externalId,
    source: 'openlibrary',
    type: 'book',
    title,
    originalTitle: null,
    posterUrl:
      doc.cover_i && doc.cover_i > 0 ? buildBookCoverUrl(doc.cover_i) : null,
    releaseYear: doc.first_publish_year ?? null,
    totalEpisodes: toPages(doc.number_of_pages_median),
    overview: null,
    author: doc.author_name?.[0]?.trim() || null,
  };
}

export class OpenLibraryAdapter implements MediaProviderAdapter {
  readonly source = 'openlibrary' as const;

  async search(
    options: SearchProviderOptions,
  ): Promise<AdapterCandidateItem[]> {
    if (options.type !== 'book') {
      return [];
    }

    const { docs } = searchResponseSchema.parse(
      await fetchJson(
        '/search.json',
        {
          q: options.query,
          fields: DOC_FIELDS,
          limit: String(options.limit),
        },
        TIMEOUT_MS,
        options.signal,
      ),
    );

    return toDocs(docs).flatMap((doc) => {
      const item = normalizeBook(doc);
      return item ? [{ item, popularity: doc.readinglog_count ?? 0 }] : [];
    });
  }
}

/** Cover and readers' score (1 to 5) of known books, by work number. */
export async function fetchBookScores(
  ids: readonly string[],
): Promise<Map<string, { coverUrl: string | null; rating: number | null }>> {
  const { docs } = searchResponseSchema.parse(
    await fetchJson(
      '/search.json',
      {
        q: `key:(${ids.map((id) => `/works/OL${id}W`).join(' OR ')})`,
        fields: 'key,title,cover_i,ratings_average',
        limit: String(ids.length),
      },
      NEW_BOOKS_TIMEOUT_MS,
    ),
  );
  return new Map(
    toDocs(docs).flatMap((doc) => {
      const book = normalizeBook(doc);
      return book
        ? [
            [
              book.externalId,
              { coverUrl: book.posterUrl, rating: doc.ratings_average ?? null },
            ] as const,
          ]
        : [];
    }),
  );
}

/** What Open Library readers are opening this week, with cover and pages. */
export async function fetchTrendingBooks(
  limit: number,
): Promise<UnifiedMediaItem[]> {
  const { works } = trendingResponseSchema.parse(
    await fetchJson(
      '/trending/weekly.json',
      { limit: String(limit), fields: DOC_FIELDS },
      TIMEOUT_MS,
    ),
  );
  return toShelfDocs(works).flatMap((doc) => normalizeBook(doc) ?? []);
}

export interface BannerCandidate {
  id: string;
  author: string;
  year: number;
  coverUrl: string;
  /** From 1 to 5. */
  rating: number | null;
}

/** The most wanted books of the week that suit the banner, one per author. */
export async function fetchBannerCandidates(
  limit: number,
): Promise<BannerCandidate[]> {
  const { works } = trendingResponseSchema.parse(
    await fetchJson(
      '/trending/weekly.json',
      { limit: String(limit), fields: DOC_FIELDS },
      NEW_BOOKS_TIMEOUT_MS,
    ),
  );
  const byAuthor = new Map<string, BannerCandidate>();
  for (const doc of toShelfDocs(works)) {
    const book = normalizeBook(doc);
    if (
      book?.author &&
      book.posterUrl &&
      book.releaseYear &&
      (doc.ratings_count ?? 0) >= MIN_BANNER_RATINGS &&
      !HIDDEN_FROM_BANNER.test((doc.subject ?? []).join(' | ')) &&
      !byAuthor.has(book.author)
    ) {
      byAuthor.set(book.author, {
        id: book.externalId,
        author: book.author,
        year: book.releaseYear,
        coverUrl: book.posterUrl,
        rating: doc.ratings_average ?? null,
      });
    }
  }
  return [...byAuthor.values()];
}

const editionsSchema = z.object({
  key: z.string(),
  editions: z.object({
    docs: z.array(
      z.object({
        title: z.string(),
        language: z.array(z.string()).nullish(),
      }),
    ),
  }),
});
const EDITION_LANGUAGES = { pt: 'por', en: 'eng' } as const;

/** "Dune (Collector's Edition)" as "Dune". */
export function cleanEditionTitle(title: string): string | null {
  const cleaned = title
    .replace(/\s*[([].*$/, '')
    .replace(
      /\s*(?:[-:–—.,]\s*)?(?:collector['’]s|deluxe|special|commemorative) edition.*$/i,
      '',
    )
    .replace(/\s+-\s+edi[cç][aã]o.*$/i, '')
    .trim();
  return cleaned && cleaned.length <= MAX_TITLE_LENGTH ? cleaned : null;
}

/** The title of each book in a language, for the ones published in it. */
export async function fetchBookTitles(
  ids: readonly string[],
  locale: 'pt' | 'en',
): Promise<Map<string, string>> {
  const { docs } = searchResponseSchema.parse(
    await fetchJson(
      '/search.json',
      {
        q: `key:(${ids.map((id) => `/works/OL${id}W`).join(' OR ')})`,
        fields: 'key,editions,editions.title,editions.language',
        lang: locale,
        limit: String(ids.length),
      },
      NEW_BOOKS_TIMEOUT_MS,
    ),
  );
  return new Map(
    docs.flatMap((value) => {
      const parsed = editionsSchema.safeParse(value);
      const id = parsed.success
        ? WORK_KEY_PATTERN.exec(parsed.data.key)?.[1]
        : null;
      const edition = parsed.data?.editions.docs[0];
      const title =
        edition?.language?.includes(EDITION_LANGUAGES[locale]) &&
        cleanEditionTitle(edition.title);
      return id && title ? [[id, title] as const] : [];
    }),
  );
}

const MONTHS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];

/** Only when one of the two cannot be a month: 03/04 could be either. */
function orderDayAndMonth([first, second, year]: number[]): number[] {
  if (first > 12) {
    return [year, second, first];
  }
  return second > 12 ? [year, first, second] : [0, 0, 0];
}

/** Reads the full dates people type there; "2026" alone says too little. */
export function parsePublishDate(text: string): string | null {
  const value = text.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const monthFirst = /^([a-z]{3,9})\.? (\d{1,2}),? (\d{4})$/i.exec(value);
  const dayFirst = /^(\d{1,2}) ([a-z]{3,9})\.?,? (\d{4})$/i.exec(value);
  const numbers = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(value);
  const monthOf = (name: string) =>
    MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;

  const [year, month, day] = iso
    ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : monthFirst
      ? [Number(monthFirst[3]), monthOf(monthFirst[1]), Number(monthFirst[2])]
      : dayFirst
        ? [Number(dayFirst[3]), monthOf(dayFirst[2]), Number(dayFirst[1])]
        : numbers
          ? orderDayAndMonth(numbers.slice(1).map(Number))
          : [0, 0, 0];

  const date = new Date(Date.UTC(year, month - 1, day));
  const isReal =
    year > 0 && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return isReal ? date.toISOString().slice(0, 10) : null;
}

/** Popular books on one subject, such as manga or programming. */
export async function fetchBooksBySubject(
  subject: string,
  limit: number,
): Promise<UnifiedMediaItem[]> {
  const { docs } = searchResponseSchema.parse(
    await fetchJson(
      '/search.json',
      {
        q: `subject:"${subject}"`,
        sort: 'trending',
        fields: DOC_FIELDS,
        limit: String(limit),
      },
      TIMEOUT_MS,
    ),
  );
  return toShelfDocs(docs).flatMap((doc) => normalizeBook(doc) ?? []);
}

export interface NewBook extends UnifiedMediaItem {
  /** First known release, as YYYY-MM-DD. */
  releasedOn: string;
}

/** Books already out, newest first. `today` is YYYY-MM-DD. */
export function selectNewBooks(
  values: readonly unknown[],
  today: string,
  limit: number,
): NewBook[] {
  return toShelfDocs(values)
    .flatMap((doc) => {
      const book = normalizeBook(doc);
      const releasedOn = (doc.publish_date ?? [])
        .flatMap((date) => parsePublishDate(date) ?? [])
        .filter(
          (date) => Number(date.slice(0, 4)) >= (doc.first_publish_year ?? 0),
        )
        .sort()[0];
      return book?.posterUrl && book.author && releasedOn && releasedOn <= today
        ? [{ ...book, releasedOn }]
        : [];
    })
    .sort((a, b) => b.releasedOn.localeCompare(a.releasedOn))
    .slice(0, limit);
}

/**
 * The latest releases that readers care about: the catalogue also gets
 * thousands of reprints and exam books, so popularity picks the candidates.
 */
export async function fetchNewBooks(
  today: string,
  limit: number,
): Promise<NewBook[]> {
  const year = Number(today.slice(0, 4));
  const { docs } = searchResponseSchema.parse(
    await fetchJson(
      '/search.json',
      {
        q: `first_publish_year:[${year - 1} TO ${year}]`,
        sort: 'trending',
        fields: `${DOC_FIELDS},publish_date`,
        limit: '200',
      },
      NEW_BOOKS_TIMEOUT_MS,
    ),
  );
  return selectNewBooks(docs, today, limit);
}

export function pickBookGenres(subjects: readonly string[]): string[] {
  const text = subjects.join(' | ');
  const found = GENRES.flatMap(([pattern, genre]) =>
    pattern.test(text) ? [genre] : [],
  );
  // "Fiction" says nothing next to a more precise genre.
  const precise = found.filter((genre) => genre !== 'Fiction');
  return (precise.length > 0 ? precise : found).slice(0, MAX_GENRES);
}

/** Descriptions are Markdown, often followed by links and a source. */
export function cleanBookDescription(
  text: string | null | undefined,
): string | null {
  const cleaned = (text ?? '')
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*(?:-{3,}|\*{3,})/)[0]
    .replace(/\(\[source\][^)]*\)+/gi, '')
    .replace(/\[([^\]]+)\](?:\([^)]*\)|\[[^\]]*\]|:\s*\S+)?/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/[*_]{1,3}([^\s*_](?:[^*_]*[^\s*_])?)[*_]{1,3}/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

/** In English, almost always. Null when there is none. */
export async function fetchDescription(
  externalId: string,
): Promise<string | null> {
  try {
    const { description } = workSchema.parse(
      await fetchJson(
        `/works/OL${externalId}W.json`,
        {},
        DESCRIPTION_TIMEOUT_MS,
      ),
    );
    return cleanBookDescription(
      typeof description === 'string' ? description : description?.value,
    );
  } catch (error) {
    // The book is still worth showing without its summary.
    console.error(
      '[openlibrary] Description unavailable:',
      error instanceof Error ? error.name : 'UnknownError',
    );
    return null;
  }
}

export async function fetchBookDetails(
  externalId: string,
  locale: 'pt' | 'en',
): Promise<MediaDetailsDTO | null> {
  const [payload, overview, titles] = await Promise.all([
    fetchJson(
      '/search.json',
      { q: `key:/works/OL${externalId}W`, fields: DOC_FIELDS, limit: '1' },
      TIMEOUT_MS,
    ),
    fetchDescription(externalId),
    // The book is still worth showing with its original title.
    fetchBookTitles([externalId], locale).catch(() => null),
  ]);

  const [doc] = toDocs(searchResponseSchema.parse(payload).docs);
  const book = doc ? normalizeBook(doc) : null;
  if (!doc || !book || book.externalId !== externalId) {
    return null;
  }

  return {
    externalId,
    source: 'openlibrary',
    type: 'book',
    title: titles?.get(externalId) ?? book.title,
    originalTitle: null,
    releaseYear: book.releaseYear,
    runtimeMinutes: null,
    seasonCount: null,
    episodeCount: book.totalEpisodes,
    // Readers rate from 1 to 5 there.
    score: doc.ratings_average ? doc.ratings_average * 2 : null,
    voteCount: doc.ratings_count ?? null,
    genres: pickBookGenres(doc.subject ?? []),
    overview,
    overviewLanguage: overview ? 'en' : null,
    posterUrl: book.posterUrl,
    backdropUrl: null,
    trailerYoutubeId: null,
    credits: [...new Set(doc.author_name ?? [])].slice(0, 3),
    cast: [],
    images: [],
  };
}
