'use client';

import { useCallback, useState } from 'react';
import { BookStage } from '@/components/books/book-stage';
import {
  LandingLibraryButton,
  type LibraryChangeHandler,
} from '@/components/home/landing-library-button';
import { useI18n } from '@/components/providers/preferences-provider';
import { GAMES_IN_LIBRARY } from '@/lib/games/library-support';
import { toMediaItem } from '@/lib/games/media-item';
import { getGamePlatform } from '@/lib/games/platforms';
import type { GameDetails, GameItem } from '@/types/games';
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
  const scores = [
    {
      label: t.games.critics,
      value: details?.metacritic ? `${details.metacritic}/100` : null,
    },
    {
      label: t.games.players,
      value: game.positiveShare ? `${game.positiveShare}%` : null,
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
  const platform = getGamePlatform(game.id);
  const facts = [
    {
      label: t.games.platform,
      value: platform ? t.games.platforms[platform] : null,
    },
    { label: t.games.released, value: game.releaseYear },
    { label: t.games.studio, value: game.studio ?? details?.studio },
    { label: t.games.genre, value: details?.genres.join(', ') },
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
      </div>
    </article>
  );
}

/** A case that opens like a book, with the leaflet and the disc inside. */
export function GameStage({
  game,
  onClosed,
  onLibraryChange,
}: {
  game: GameItem;
  onClosed: () => void;
  /** For the library page, which updates in place instead of reloading. */
  onLibraryChange?: LibraryChangeHandler;
}) {
  const { t } = useI18n();
  const { details, isLoading } = useGameDetails(game.id);
  const [isPlaying, setIsPlaying] = useState(false);
  const stopPlaying = useCallback(() => setIsPlaying(false), []);
  const hasMedia = Boolean(details?.trailer || details?.images.length);

  return (
    <>
      <BookStage
        book={{
          externalId: game.id,
          source: 'steam',
          type: 'game',
          title: game.title,
          posterUrl: game.coverUrl,
          releaseYear: game.releaseYear,
          totalEpisodes: null,
        }}
        origin="cover"
        caseFront={<GameCaseFront game={game} />}
        caseSpine={<GameCaseSpine game={game} />}
        onClosed={onClosed}
        left={<Leaflet game={game} details={details} isLoading={isLoading} />}
        right={
          <div className="game-tray">
            <div className="game-well">
              <button
                type="button"
                className="game-disc"
                disabled={!hasMedia}
                onClick={() => setIsPlaying(true)}
                aria-label={`${t.games.discAriaPrefix} ${game.title}`}
              >
                <span
                  className="game-disc-face"
                  style={{ backgroundImage: `url("${game.coverUrl}")` }}
                />
                <span className="game-disc-shine" />
                <span className="game-disc-hub" />
                {hasMedia ? (
                  <span className="game-disc-play">
                    <svg viewBox="0 0 12 12" fill="currentColor">
                      <path d="M2.5 1.2v9.6L10.8 6z" />
                    </svg>
                    {details?.trailer
                      ? t.games.watchTrailer
                      : t.games.viewPictures}
                  </span>
                ) : null}
              </button>
            </div>
            {isLoading || hasMedia ? null : (
              <p className="game-tray-hint">{t.games.noMedia}</p>
            )}
            {GAMES_IN_LIBRARY ? (
              <div className="text-center">
                <LandingLibraryButton
                  item={toMediaItem(game)}
                  onChange={onLibraryChange}
                />
              </div>
            ) : null}
          </div>
        }
      />
      {isPlaying && details ? (
        <GameTrailer game={game} details={details} onClose={stopPlaying} />
      ) : null}
    </>
  );
}
