'use client';

import { useCallback, useState } from 'react';
import { BookStage } from '@/components/books/book-stage';
import { DiscTray } from '@/components/games/disc-tray';
import { GameTrailer } from '@/components/games/game-trailer';
import {
  LandingLibraryButton,
  type LibraryChangeHandler,
} from '@/components/home/landing-library-button';
import {
  formatMinutes,
  TrailerPlayer,
} from '@/components/home/landing-media-details';
import { useI18n } from '@/components/providers/preferences-provider';
import { PosterImage } from '@/components/shared/poster-image';
import { translateGenre } from '@/lib/i18n/genres';
import { getNoCover } from '@/lib/no-cover';
import { getFilmCoverId } from '@/lib/media/film-cover';
import { toLargeImage } from '@/lib/large-image';
import type { MediaDetailsDTO, UserEntryMediaDTO } from '@/types/media';
import { useMediaDetails } from './use-media-details';
import '@/components/games/games.css';

function FilmCaseFront({ media }: { media: UserEntryMediaDTO }) {
  const { t } = useI18n();
  return (
    <span
      aria-hidden="true"
      className="game-case-front"
      data-format={media.type}
    >
      <span className="game-case-band">
        <span>KOMA</span>
        <span className="game-case-light uppercase">
          {t.common.formats[media.type]}
        </span>
      </span>
      <span className="game-case-art">
        <PosterImage
          src={media.posterUrl}
          alt=""
          seed={media.externalId}
          fill
          sizes="(min-width: 760px) 450px, 60vw"
          className="object-cover"
        />
      </span>
    </span>
  );
}

/** The paper that comes on the left side of the case. */
function Leaflet({
  media,
  details,
  isLoading,
}: {
  media: UserEntryMediaDTO;
  details: MediaDetailsDTO | null;
  isLoading: boolean;
}) {
  const { t, locale } = useI18n();
  const { type } = media;
  const episodes = details?.episodeCount ?? media.totalEpisodes;
  const picture = details?.backdropUrl ?? details?.images[0];
  const scores = [
    {
      label: t.coverCase.score,
      value: details?.score ? `★ ${details.score.toFixed(1)}` : null,
      isGold: true,
    },
    {
      label: type === 'movie' ? t.coverCase.duration : t.coverCase.perEpisode,
      value: details?.runtimeMinutes
        ? formatMinutes(details.runtimeMinutes)
        : null,
      isGold: false,
    },
    {
      label: t.coverCase.episodes,
      value: type !== 'movie' && episodes ? String(episodes) : null,
      isGold: false,
    },
  ].filter((score) => score.value);
  const facts = [
    {
      label: t.games.released,
      value: details?.releaseYear ?? media.releaseYear,
    },
    { label: t.coverCase.seasons, value: details?.seasonCount },
    {
      label:
        type === 'movie'
          ? t.landing.search.director
          : type === 'tv'
            ? t.landing.search.creators
            : t.landing.search.studio,
      value: details?.credits.join(', '),
    },
    { label: t.games.genre, value: details?.genres
        .slice(0, 3)
        .map((genre) => translateGenre(genre, locale))
        .join(', ') },
  ].filter((fact) => fact.value);

  return (
    <article className="game-leaflet">
      <span aria-hidden="true" className="game-clip" data-side="left" />
      <span aria-hidden="true" className="game-clip" data-side="right" />
      <div className="game-leaflet-picture">
        {picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={picture} alt="" />
        ) : null}
      </div>
      <div className="game-leaflet-body">
        <h2 className="game-leaflet-title font-display">{media.title}</h2>
        {scores.length > 0 ? (
          <dl className="game-leaflet-scores">
            {scores.map((score) => (
              <div key={score.label} data-gold={score.isGold || undefined}>
                <dd>{score.value}</dd>
                <dt>{score.label}</dt>
              </div>
            ))}
          </dl>
        ) : null}
        <h3 className="game-leaflet-heading">{t.landing.search.synopsis}</h3>
        <p className="game-leaflet-summary">
          {isLoading
            ? t.games.summaryLoading
            : (details?.overview ?? t.landing.search.noSynopsis)}
        </p>
        <dl className="game-leaflet-facts">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </article>
  );
}

/**
 * The case of a film, a series or an anime: the same as the one of a game,
 * in the colour of its format, with a disc that plays the trailer.
 */
export function FilmStage({
  media,
  onClosed,
  onLibraryChange,
}: {
  media: UserEntryMediaDTO;
  onClosed: () => void;
  onLibraryChange: LibraryChangeHandler;
}) {
  const { details, isLoading } = useMediaDetails(media.type, media.externalId);
  const [isPlaying, setIsPlaying] = useState(false);
  const stopPlaying = useCallback(() => setIsPlaying(false), []);
  const posterUrl = media.posterUrl ?? getNoCover(media.externalId).url;
  const videoId = details?.trailerYoutubeId;
  const images = details?.images ?? [];
  const hasMedia = Boolean(videoId || images.length);

  return (
    <>
      <BookStage
        book={{ ...media, externalId: getFilmCoverId(media) }}
        origin="cover"
        caseFront={<FilmCaseFront media={media} />}
        caseSpine={
          <span
            aria-hidden="true"
            className="game-case-spine"
            data-format={media.type}
          >
            <span className="game-case-spine-top" />
            <span className="game-case-spine-title">{media.title}</span>
          </span>
        }
        onClosed={onClosed}
        left={<Leaflet media={media} details={details} isLoading={isLoading} />}
        right={
          <DiscTray
            title={media.title}
            coverUrl={posterUrl}
            hasTrailer={Boolean(videoId)}
            hasMedia={hasMedia}
            isLoading={isLoading}
            onPlay={() => setIsPlaying(true)}
          >
            <LandingLibraryButton
              item={{ ...media, originalTitle: null, overview: null }}
              onChange={onLibraryChange}
            />
          </DiscTray>
        }
      />
      {isPlaying ? (
        <GameTrailer
          title={media.title}
          trailer={
            videoId
              ? {
                  url: videoId,
                  thumbnailUrl: details?.backdropUrl ?? posterUrl,
                }
              : null
          }
          images={images.map((image) => ({
            thumbnailUrl: image,
            url: toLargeImage(image),
          }))}
          renderTrailer={(id) => (
            <TrailerPlayer videoId={id} title={media.title} />
          )}
          onClose={stopPlaying}
        />
      ) : null}
    </>
  );
}
