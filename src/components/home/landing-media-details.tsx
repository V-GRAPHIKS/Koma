'use client';

import { getMediaFormat, isManga } from '@/lib/books/manga';
import { MediaImage } from '@/components/shared/media-image';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ImageLightbox } from '@/components/home/image-lightbox';
import {
  LandingLibraryButton,
  type LibraryChangeHandler,
} from '@/components/home/landing-library-button';
import { MEDIA_TYPE_BADGE_STYLES } from '@/components/library/entry-card';
import { useI18n } from '@/components/providers/preferences-provider';
import { translateGenre } from '@/lib/i18n/genres';
import { PosterImage } from '@/components/shared/poster-image';
import { BOOKS_IN_LIBRARY } from '@/lib/books/library-support';
import type {
  MediaCastMemberDTO,
  MediaDetailsDTO,
  UnifiedMediaItem,
} from '@/types/media';

interface LandingMediaDetailsProps {
  item: UnifiedMediaItem;
  /** Omitted when there is no list to go back to. */
  onBack?: () => void;
  onClose: () => void;
  onLibraryChange?: LibraryChangeHandler;
}

interface DetailsOutcome {
  key: string;
  details: MediaDetailsDTO | null;
}

/** Only TMDB and AniList hosts are configured for the image optimizer. */
function isOptimizable(url: string): boolean {
  return (
    url.startsWith('https://image.tmdb.org/') ||
    url.startsWith('https://s4.anilist.co/') ||
    url.startsWith('https://covers.openlibrary.org/')
  );
}

export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return `${rest} min`;
  }
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

function RemoteImage({
  src,
  alt,
  sizes,
}: {
  src: string;
  alt: string;
  sizes: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return null;
  }

  return (
    <MediaImage
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      unoptimized={!isOptimizable(src)}
      className="object-cover"
      onError={() => setFailed(true)}
    />
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-bold text-ink sm:text-base">
        {title}
      </h3>
      {children}
    </section>
  );
}

function CastCard({ member }: { member: MediaCastMemberDTO }) {
  const { t } = useI18n();

  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-elevated/60">
      <div className="relative aspect-[2/3] w-full bg-elevated">
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center font-display text-2xl font-bold text-ink-muted"
        >
          {member.name.charAt(0)}
        </span>
        {member.imageUrl ? (
          <RemoteImage
            src={member.imageUrl}
            alt={member.name}
            sizes="(min-width: 768px) 140px, 30vw"
          />
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 p-2.5">
        <p className="break-words text-sm font-semibold leading-snug text-ink">
          {member.name}
        </p>
        {member.character ? (
          <p className="break-words text-xs leading-snug text-ink-muted">
            {member.character}
          </p>
        ) : null}
        {member.voiceActor ? (
          <div className="mt-auto flex min-w-0 items-center gap-2 pt-1.5">
            {member.voiceActor.imageUrl ? (
              <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-line-strong bg-elevated">
                <RemoteImage
                  src={member.voiceActor.imageUrl}
                  alt=""
                  sizes="32px"
                />
              </span>
            ) : null}
            <p className="min-w-0 break-words text-xs leading-tight text-ink-secondary">
              {/* The section title already says these are the voices. */}
              <span className="sr-only">{t.landing.search.voiceLabel}: </span>
              {member.voiceActor.name}
            </p>
          </div>
        ) : null}
      </div>
    </li>
  );
}

const TRAILER_ORIGIN = 'https://www.youtube-nocookie.com';
const TRAILER_VOLUME = 20;

/**
 * YouTube player that starts at `TRAILER_VOLUME`. The volume can only be set
 * by message, so playback waits for it instead of autoplaying at full sound.
 */
export function TrailerPlayer({ videoId, title }: { videoId: string; title: string }) {
  const frameRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    const send = (message: Record<string, unknown>) =>
      frameRef.current?.contentWindow?.postMessage(
        JSON.stringify({ ...message, id: videoId, channel: 'widget' }),
        TRAILER_ORIGIN,
      );
    const command = (func: string, args: unknown[] = []) =>
      send({ event: 'command', func, args });

    // The player only answers once it has loaded: ask until it does.
    const handshake = setInterval(() => send({ event: 'listening' }), 200);

    const handleMessage = (event: MessageEvent) => {
      if (
        event.origin !== TRAILER_ORIGIN ||
        event.source !== frameRef.current?.contentWindow ||
        typeof event.data !== 'string' ||
        !event.data.includes('"onReady"')
      ) {
        return;
      }
      clearInterval(handshake);
      window.removeEventListener('message', handleMessage);
      command('setVolume', [TRAILER_VOLUME]);
      command('playVideo');
    };
    window.addEventListener('message', handleMessage);

    return () => {
      clearInterval(handshake);
      window.removeEventListener('message', handleMessage);
    };
  }, [videoId]);

  return (
    <iframe
      ref={frameRef}
      src={`${TRAILER_ORIGIN}/embed/${videoId}?enablejsapi=1&rel=0&origin=${encodeURIComponent(window.location.origin)}`}
      title={title}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      className="absolute inset-0 h-full w-full"
    />
  );
}

function Trailer({
  videoId,
  title,
  coverUrl,
}: {
  videoId: string;
  title: string;
  coverUrl: string | null;
}) {
  const { t } = useI18n();
  const [isPlaying, setIsPlaying] = useState(false);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-line bg-canvas">
      {isPlaying ? (
        <TrailerPlayer
          videoId={videoId}
          title={`${t.landing.search.trailer} — ${title}`}
        />
      ) : (
        <button
          type="button"
          onClick={() => setIsPlaying(true)}
          className="group absolute inset-0 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-bright"
        >
          {/* A still from the title: YouTube is only contacted on play. */}
          {coverUrl ? (
            <span className="absolute inset-0 opacity-55">
              <RemoteImage
                src={coverUrl}
                alt=""
                sizes="(min-width: 896px) 896px, 100vw"
              />
            </span>
          ) : null}
          <span className="relative inline-flex h-12 items-center gap-2.5 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink shadow-lg transition group-hover:bg-accent-hover">
            <span aria-hidden="true">▶</span>
            {t.landing.search.playTrailer}
          </span>
        </button>
      )}
    </div>
  );
}

function Gallery({ images, title }: { images: string[]; title: string }) {
  const { t } = useI18n();
  const [openedImage, setOpenedImage] = useState<string | null>(null);
  const closeImage = useCallback(() => setOpenedImage(null), []);

  return (
    <>
      <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
        {images.map((image, index) => (
          <li
            key={image}
            className="relative aspect-video overflow-hidden rounded-xl border border-line bg-elevated transition hover:border-accent-bright/70"
          >
            <RemoteImage
              src={image}
              alt=""
              sizes="(min-width: 768px) 290px, (min-width: 640px) 50vw, 100vw"
            />
            <button
              type="button"
              onClick={() => setOpenedImage(image)}
              aria-label={`${t.landing.search.enlargeImage} ${index + 1}/${images.length}`}
              className="absolute inset-0 cursor-zoom-in rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-bright"
            />
          </li>
        ))}
      </ul>
      {openedImage ? (
        <ImageLightbox
          src={openedImage}
          alt={`${t.landing.search.gallery} — ${title}`}
          onClose={closeImage}
        />
      ) : null}
    </>
  );
}

export function LandingMediaDetails({
  item,
  onBack,
  onClose,
  onLibraryChange,
}: LandingMediaDetailsProps) {
  const { t, locale } = useI18n();
  const [outcome, setOutcome] = useState<DetailsOutcome | null>(null);
  const [attempt, setAttempt] = useState(0);
  const backRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const url = `/api/media/details/${item.type}/${encodeURIComponent(item.externalId)}?lang=${locale}${isManga(item) ? '&source=anilist' : ''}`;
  const requestKey = `${url}#${attempt}`;
  const current = outcome?.key === requestKey ? outcome : null;
  const details = current?.details ?? null;

  useEffect(() => {
    (backRef.current ?? closeRef.current)?.focus();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Details failed with HTTP ${response.status}.`);
        }
        const data = (await response.json()) as MediaDetailsDTO;
        setOutcome({ key: requestKey, details: data });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setOutcome({ key: requestKey, details: null });
        }
      });

    return () => controller.abort();
  }, [requestKey, url]);

  // The search result fills the header while the full details load.
  const title = details?.title ?? item.title;
  const originalTitle = details ? details.originalTitle : item.originalTitle;
  const posterUrl = details?.posterUrl ?? item.posterUrl;
  const releaseYear = details?.releaseYear ?? item.releaseYear;

  const facts: string[] = [];
  if (releaseYear) {
    facts.push(String(releaseYear));
  }
  if (details?.runtimeMinutes) {
    const runtime = formatMinutes(details.runtimeMinutes);
    const isSingle = details.type === 'movie' || details.episodeCount === 1;
    facts.push(
      isSingle ? runtime : `${runtime} ${t.landing.search.perEpisode}`,
    );
  }
  if (details?.seasonCount) {
    facts.push(
      `${details.seasonCount} ${
        details.seasonCount === 1
          ? t.landing.search.season
          : t.landing.search.seasons
      }`,
    );
  }
  if (details?.episodeCount && details.episodeCount > 1) {
    facts.push(
      `${details.episodeCount} ${
        isManga(details)
          ? t.books.chaptersShort
          : details.type === 'book'
            ? t.books.pagesShort
            : t.library.search.episodesShort
      }`,
    );
  }

  const creditsLabel =
    item.type === 'movie'
      ? t.landing.search.director
      : item.type === 'tv'
        ? t.landing.search.creators
        : item.type === 'book'
          ? t.books.author
          : t.landing.search.studio;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-line bg-elevated/45 px-4 py-3 sm:px-5">
        {onBack ? (
          <button
            ref={backRef}
            type="button"
            onClick={onBack}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-line-strong bg-surface px-3 text-xs font-semibold text-ink transition hover:border-accent-bright/70 hover:bg-elevated"
          >
            <span aria-hidden="true">←</span>
            {t.landing.search.back}
          </button>
        ) : (
          <span />
        )}
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={t.library.search.closeSearch}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-surface text-lg text-ink transition hover:border-accent-bright/70 hover:bg-elevated"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>

      <div
        data-dialog-scroll
        className="min-h-0 flex-1 overflow-y-auto pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
      >
        {details?.backdropUrl ? (
          <div className="relative h-36 w-full sm:h-56">
            <RemoteImage
              src={details.backdropUrl}
              alt=""
              sizes="(min-width: 896px) 896px, 100vw"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-surface to-transparent" />
          </div>
        ) : null}

        <div className="space-y-6 p-4 sm:p-5">
          <div className="flex min-w-0 gap-4">
            <div className="relative aspect-[2/3] w-24 shrink-0 self-start overflow-hidden rounded-xl border border-line bg-elevated sm:w-36">
              <PosterImage
                src={posterUrl}
                alt={title}
                seed={item.externalId}
                fill
                sizes="(min-width: 640px) 144px, 96px"
                unoptimized={posterUrl !== null && !isOptimizable(posterUrl)}
                className="object-cover"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-2.5">
              <h2 className="break-words font-display text-xl font-extrabold leading-tight text-ink sm:text-3xl">
                {title}
              </h2>
              {originalTitle ? (
                <p className="break-words text-xs text-ink-muted">
                  {originalTitle}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span
                  className={`inline-flex h-6 items-center rounded border px-2 font-semibold ${MEDIA_TYPE_BADGE_STYLES[getMediaFormat(item)]}`}
                >
                  {t.common.formats[getMediaFormat(item)]}
                </span>
                {details?.score ? (
                  <span className="inline-flex h-6 items-center rounded border border-gold/40 bg-gold-soft px-2 font-bold tabular-nums text-gold">
                    ★ {details.score.toFixed(1)}
                  </span>
                ) : null}
                {facts.map((fact) => (
                  <span
                    key={fact}
                    className="inline-flex h-6 items-center rounded border border-line bg-elevated px-2 text-xs tabular-nums text-ink-secondary"
                  >
                    {fact}
                  </span>
                ))}
              </div>

              {details && details.genres.length > 0 ? (
                <p className="text-xs text-ink-secondary">
                  {details.genres
                    .map((genre) => translateGenre(genre, locale))
                    .join(' · ')}
                </p>
              ) : null}
              {details && details.credits.length > 0 ? (
                <p className="break-words text-xs text-ink-secondary">
                  <span className="text-ink-muted">{creditsLabel}: </span>
                  {details.credits.join(', ')}
                </p>
              ) : null}
              {details && (BOOKS_IN_LIBRARY || item.type !== 'book') ? (
                <LandingLibraryButton
                  key={`${item.source}:${item.type}:${item.externalId}`}
                  item={item}
                  onChange={onLibraryChange}
                />
              ) : null}
            </div>
          </div>

          {current === null ? (
            <div aria-busy="true" className="space-y-3">
              <div className="velvet-shimmer h-4 w-1/3 rounded-md" />
              <div className="velvet-shimmer h-20 w-full rounded-xl" />
              <div className="velvet-shimmer aspect-video w-full rounded-2xl" />
            </div>
          ) : details === null ? (
            <div
              role="alert"
              className="rounded-2xl border border-status-dropped/35 bg-status-dropped-soft px-4 py-3 text-xs font-medium text-status-dropped"
            >
              <p>{t.landing.search.detailsError}</p>
              <button
                type="button"
                onClick={() => setAttempt((value) => value + 1)}
                className="mt-2 font-semibold underline underline-offset-2"
              >
                {t.landing.search.retry}
              </button>
            </div>
          ) : (
            <>
              <Section title={t.landing.search.synopsis}>
                <p className="whitespace-pre-line break-words text-sm leading-relaxed text-ink-secondary">
                  {details.overview ?? t.landing.search.noSynopsis}
                </p>
                {locale === 'pt' && details.overviewLanguage === 'en' ? (
                  <p className="mt-2 text-xs text-ink-muted">
                    {t.landing.search.englishSynopsis}
                  </p>
                ) : null}
              </Section>

              {details.type === 'book' ? null : (
                <Section title={t.landing.search.trailer}>
                  {details.trailerYoutubeId ? (
                    <Trailer
                      key={details.trailerYoutubeId}
                      videoId={details.trailerYoutubeId}
                      title={details.title}
                      coverUrl={details.backdropUrl ?? details.images[0] ?? null}
                    />
                  ) : (
                    <p className="text-sm text-ink-muted">
                      {t.landing.search.noTrailer}
                    </p>
                  )}
                </Section>
              )}

              {details.cast.length > 0 ? (
                <Section
                  title={
                    details.type === 'anime' || isManga(details)
                      ? t.landing.search.characters
                      : t.landing.search.cast
                  }
                >
                  <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
                    {details.cast.map((member, index) => (
                      <CastCard key={`${member.name}:${index}`} member={member} />
                    ))}
                  </ul>
                </Section>
              ) : null}

              {details.images.length > 0 ? (
                <Section title={t.landing.search.gallery}>
                  <Gallery images={details.images} title={details.title} />
                </Section>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
