'use client';

import { useI18n } from '@/components/providers/preferences-provider';
import { PosterImage } from '@/components/shared/poster-image';
import type { UnifiedMediaItem } from '@/types/media';
import '@/components/games/games.css';

type FilmMedia = Pick<
  UnifiedMediaItem,
  'type' | 'externalId' | 'posterUrl' | 'title'
>;

/** The case of a film, a series or an anime, in the colour of its format. */
export function FilmCaseFront({ media }: { media: FilmMedia }) {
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

export function FilmCaseSpine({ media }: { media: FilmMedia }) {
  return (
    <span
      aria-hidden="true"
      className="game-case-spine"
      data-format={media.type}
    >
      <span className="game-case-spine-top" />
      <span className="game-case-spine-title">{media.title}</span>
    </span>
  );
}
