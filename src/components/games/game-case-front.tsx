'use client';

import { useI18n } from '@/components/providers/preferences-provider';
import { PosterImage } from '@/components/shared/poster-image';
import {
  CONSOLES,
  isOtherCase,
  OTHER_CASES,
  type ConsoleSymbolName,
  type GameConsole,
} from '@/lib/games/consoles';
import type { GameItem } from '@/types/games';
import { useGameConsole } from './use-game-console';
import './games.css';
import './consoles.css';

/** Kinds of machine: the logos of the makers are their trademarks. */
const SYMBOLS: Record<ConsoleSymbolName, string> = {
  pad: 'M7 7h10a5 5 0 0 1 5 5.4l-.3 3.4a2.4 2.4 0 0 1-4.3 1.2L15.5 14.5h-7L6.6 17a2.4 2.4 0 0 1-4.3-1.2L2 12.4A5 5 0 0 1 7 7zM7 10v2.5M5.75 11.25h2.5M16.5 11.25h.01',
  retro: 'M2 7.5h20v9H2zM6.5 10.5v3M5 12h3M14.5 12h.01M18 12h.01',
  handheld: 'M2 6.5h20v11H2zM7.5 6.5v11M16.5 6.5v11M4.75 12h.01M19.25 12h.01',
  stick: 'M4 15h16v5H4zM12 15V8.5M12 8.5a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5z',
  headset: 'M3 8h18v9h-5.5L12 14l-3.5 3H3zM7 8V5.5h10V8',
  computer: 'M3 4h18v12H3zM12 16v4M8 20h8',
  phone: 'M7 2.5h10v19H7zM11 18.5h2',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
  layers: 'M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5',
};

function CaseSymbol({ console }: { console: GameConsole }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d={
          SYMBOLS[
            isOtherCase(console)
              ? OTHER_CASES[console]
              : CONSOLES[console].symbol
          ]
        }
      />
    </svg>
  );
}

/** The printed spine of a case, read from top to bottom. */
export function GameCaseSpine({ game }: { game: GameItem }) {
  const console = useGameConsole(game);

  return (
    <span
      aria-hidden="true"
      className="game-case-spine"
      data-console={console ?? undefined}
    >
      <span className="game-case-spine-top">
        {console ? <CaseSymbol console={console} /> : null}
      </span>
      <span className="game-case-spine-title">{game.title}</span>
    </span>
  );
}

/**
 * The printed front of a case, the same on display and when it opens. Its
 * colour, name and symbol tell the console the game was first made for.
 */
export function GameCaseFront({ game }: { game: GameItem }) {
  const { t } = useI18n();
  const console = useGameConsole(game);

  return (
    <span
      aria-hidden="true"
      className="game-case-front"
      data-console={console ?? undefined}
    >
      <span className="game-case-band">
        {console ? (
          <span className="game-case-brand">
            <CaseSymbol console={console} />
            {isOtherCase(console)
              ? t.games.cases[console]
              : CONSOLES[console].name}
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
    </span>
  );
}
