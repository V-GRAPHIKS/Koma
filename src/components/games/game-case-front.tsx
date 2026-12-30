'use client';

import { useI18n } from '@/components/providers/preferences-provider';
import { PosterImage } from '@/components/shared/poster-image';
import type { GameItem, GamePlatform } from '@/types/games';
import { useGamePlatform } from './use-game-platform';
import './games.css';

/** Any console: the logos of the makers are their trademarks. */
function ConsoleSymbol() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 7h10a5 5 0 0 1 5 5.4l-.3 3.4a2.4 2.4 0 0 1-4.3 1.2L15.5 14.5h-7L6.6 17a2.4 2.4 0 0 1-4.3-1.2L2 12.4A5 5 0 0 1 7 7zM7 10v2.5M5.75 11.25h2.5M16.5 11.25h.01" />
    </svg>
  );
}

function ComputerSymbol() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 4h18v12H3zM12 16v4M8 20h8" />
    </svg>
  );
}

function PlatformSymbol({ platform }: { platform: GamePlatform | null }) {
  if (platform === null || platform === 'multi') {
    return null;
  }
  return platform === 'pc' ? <ComputerSymbol /> : <ConsoleSymbol />;
}

/** The printed spine of a case, read from top to bottom. */
export function GameCaseSpine({ game }: { game: GameItem }) {
  const platform = useGamePlatform(game);

  return (
    <span
      aria-hidden="true"
      className="game-case-spine"
      data-platform={platform ?? undefined}
    >
      <span className="game-case-spine-top">
        <PlatformSymbol platform={platform} />
      </span>
      <span className="game-case-spine-title">{game.title}</span>
    </span>
  );
}

/**
 * The printed front of a case, the same on display and when it opens. Its
 * colour and symbol tell the platform the game was first made for.
 */
export function GameCaseFront({ game }: { game: GameItem }) {
  const { t } = useI18n();
  const platform = useGamePlatform(game);

  return (
    <span
      aria-hidden="true"
      className="game-case-front"
      data-platform={platform ?? undefined}
    >
      <span className="game-case-band">
        {platform && platform !== 'multi' ? (
          <span className="game-case-brand">
            <PlatformSymbol platform={platform} />
            {t.games.platforms[platform]}
          </span>
        ) : (
          <>
            <span>KOMA</span>
            <span className="game-case-light uppercase">{t.sections.games}</span>
          </>
        )}
      </span>
      <span className="game-case-art">
        <PosterImage
          src={game.coverUrl}
          seed={game.id}
          alt=""
          fill
          sizes="(min-width: 760px) 450px, 60vw"
          className="object-cover"
        />
      </span>
      {platform === 'multi' ? (
        <span className="game-case-tag">{t.games.multiplatform}</span>
      ) : null}
    </span>
  );
}
