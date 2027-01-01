'use client';

import { useCallback, useState } from 'react';
import { BookStage } from '@/components/books/book-stage';
import {
  LandingLibraryButton,
  type LibraryChangeHandler,
} from '@/components/home/landing-library-button';
import { TrailerPlayer } from '@/components/home/landing-media-details';
import { useI18n } from '@/components/providers/preferences-provider';
import { GAMES_IN_LIBRARY } from '@/lib/games/library-support';
import { toMediaItem } from '@/lib/games/media-item';
import type { GameDetails, GameItem } from '@/types/games';
import type { SiteSection } from '@/types/media';
import { DiscTray } from './disc-tray';
import { GameCaseFront, GameCaseSpine } from './game-case-front';
import { GameTrailer } from './game-trailer';
import { useGameDetails } from './use-game-details';

/** The paper that comes on the left side of the case. */
function Leaflet({
  game,
  details,
  isLoading,
}: {
  game: GameItem;
  details: GameDetails | null;
  isLoading: boolean;
}) {
  const { t } = useI18n();
  const playerScore = details?.playerScore ?? game.playerScore;
  const scores = [
    {
      label: t.games.critics,
      value: details?.criticScore ? `${details.criticScore}/100` : null,
    },
    {
      label: t.games.players,
      value: playerScore ? `${playerScore}/100` : null,
    },
    {
      label: t.games.age,
      value: details?.pegi ? `PEGI ${details.pegi}` : null,
    },
  ]
    .filter((score) => score.value)
    // The critics in gold, or the players when there are no critics.
    .map((score, index) => ({
      ...score,
      isGold: index === 0 && score.label !== t.games.age,
    }));
  const facts = [
    {
      label: t.games.platform,
      value: details?.platforms.join(', '),
    },
    { label: t.games.released, value: game.releaseYear },
    { label: t.games.studio, value: game.studio ?? details?.studio },
    { label: t.games.genre, value: details?.genres
        .slice(0, 3)
        .map((genre) => t.games.genres[genre])
        .join(', ') },
  ].filter((fact) => fact.value);
  const picture = details?.images[0]?.thumbnailUrl;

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
        <h2 className="game-leaflet-title font-display">{game.title}</h2>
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
        <h3 className="game-leaflet-heading">{t.games.summary}</h3>
        <p className="game-leaflet-summary">
          {isLoading
            ? t.games.summaryLoading
            : (details?.summary ?? t.games.noSummary)}
        </p>
        <dl className="game-leaflet-facts">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
        {details?.creditUrl ? (
          <p className="game-leaflet-credit">
            <a href={details.creditUrl} target="_blank" rel="noreferrer">
              {t.games.credit}
            </a>
          </p>
        ) : null}
      </div>
    </article>
  );
}

/** A case that opens like a book, with the leaflet and the disc inside. */
export function GameStage({
  game,
  accent,
  onClosed,
  onLibraryChange,
}: {
  game: GameItem;
  /** Takes the colours of this section instead of the brand red. */
  accent?: SiteSection;
  onClosed: () => void;
  /** For the library page, which updates in place instead of reloading. */
  onLibraryChange?: LibraryChangeHandler;
}) {
  const { details, isLoading } = useGameDetails(game.id, game.source);
  const [isPlaying, setIsPlaying] = useState(false);
  const stopPlaying = useCallback(() => setIsPlaying(false), []);
  const hasMedia = Boolean(details?.trailer || details?.images.length);

  return (
    <>
      <BookStage
        book={{
          externalId: game.id,
          source: game.source,
          type: 'game',
          title: game.title,
          posterUrl: game.coverUrl,
          releaseYear: game.releaseYear,
          totalEpisodes: null,
        }}
        origin="cover"
        caseFront={<GameCaseFront game={game} />}
        caseSpine={<GameCaseSpine game={game} />}
        accent={accent}
        onClosed={onClosed}
        left={<Leaflet game={game} details={details} isLoading={isLoading} />}
        right={
          <DiscTray
            title={game.title}
            coverUrl={game.coverUrl}
            hasTrailer={Boolean(details?.trailer)}
            hasMedia={hasMedia}
            isLoading={isLoading}
            onPlay={() => setIsPlaying(true)}
          >
            {GAMES_IN_LIBRARY ? (
              <LandingLibraryButton
                item={toMediaItem(game)}
                onChange={onLibraryChange}
              />
            ) : null}
          </DiscTray>
        }
      />
      {isPlaying && details ? (
        <GameTrailer
          title={game.title}
          trailer={details.trailer}
          images={details.images}
          renderTrailer={
            details.trailer?.kind === 'youtube'
              ? (videoId) => (
                  <TrailerPlayer videoId={videoId} title={game.title} />
                )
              : undefined
          }
          accent={accent}
          onClose={stopPlaying}
        />
      ) : null}
    </>
  );
}
