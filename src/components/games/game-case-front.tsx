import Image from 'next/image';
import type { GameItem } from '@/types/games';

/** The printed front of a case, the same on display and when it opens. */
export function GameCaseFront({ game }: { game: GameItem }) {
  return (
    <span aria-hidden="true" className="game-case-front">
      <span className="game-case-band">
        <span>KOMA</span>
        <span>GAMES</span>
      </span>
      <span className="game-case-art">
        <Image
          src={game.coverUrl}
          alt=""
          fill
          sizes="(min-width: 760px) 450px, 60vw"
          className="object-cover"
        />
      </span>
    </span>
  );
}
