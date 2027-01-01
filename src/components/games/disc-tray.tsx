'use client';

import type { ReactNode } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';

/** The right side of a case: the disc, and the buttons below it. */
export function DiscTray({
  title,
  coverUrl,
  hasTrailer,
  hasMedia,
  isLoading,
  onPlay,
  children,
}: {
  title: string;
  coverUrl: string;
  hasTrailer: boolean;
  /** A trailer, or pictures to show in its place. */
  hasMedia: boolean;
  isLoading: boolean;
  onPlay: () => void;
  /** The library button. */
  children?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="game-tray">
      <div className="game-well">
        <button
          type="button"
          className="game-disc"
          disabled={!hasMedia}
          onClick={onPlay}
          aria-label={`${t.games.discAriaPrefix} ${title}`}
        >
          <span
            className="game-disc-face"
            style={{ backgroundImage: `url("${coverUrl}")` }}
          />
          <span className="game-disc-shine" />
          <span className="game-disc-hub" />
        </button>
      </div>
      {isLoading || hasMedia ? null : (
        <p className="game-tray-hint">{t.games.noMedia}</p>
      )}
      <div className="game-tray-actions">
        {/* There while it loads, so that the other button does not move. */}
        {isLoading || hasMedia ? (
          <button
            type="button"
            className="game-disc-play"
            disabled={!hasMedia}
            onClick={onPlay}
          >
            <svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
              <path d="M2.5 1.2v9.6L10.8 6z" />
            </svg>
            {hasMedia && !hasTrailer ? t.games.viewPictures : t.games.watchTrailer}
          </button>
        ) : null}
        {children}
      </div>
    </div>
  );
}
