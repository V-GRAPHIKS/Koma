'use client';

import { useEffect, useState } from 'react';
import type { PlatformFilter } from '@/lib/games/platforms';
import type { GameItem } from '@/types/games';

const NO_GAMES: GameItem[] = [];
/** Kept while the page is open: choosing a platform again is instant. */
const loaded = new Map<PlatformFilter, GameItem[]>();

/** The games to suggest for the platform that is chosen, if there is one. */
export function usePlatformGames(platform: PlatformFilter): {
  games: GameItem[];
  isLoading: boolean;
} {
  const [answer, setAnswer] = useState<{
    platform: PlatformFilter;
    games: GameItem[];
  } | null>(null);

  useEffect(() => {
    if (platform === 'all' || loaded.has(platform)) {
      return;
    }
    const controller = new AbortController();
    const load = async () => {
      let games = NO_GAMES;
      try {
        const response = await fetch(
          `/api/games/suggestions?platform=${platform}`,
          { signal: controller.signal },
        );
        if (response.ok) {
          games = ((await response.json()) as { items: GameItem[] }).items;
          loaded.set(platform, games);
        }
      } catch {
        // Without them the search still works, so a failure needs no message.
      }
      if (!controller.signal.aborted) {
        setAnswer({ platform, games });
      }
    };
    void load();
    return () => controller.abort();
  }, [platform]);

  if (platform === 'all') {
    return { games: NO_GAMES, isLoading: false };
  }
  const games =
    loaded.get(platform) ??
    (answer?.platform === platform ? answer.games : null);
  return { games: games ?? NO_GAMES, isLoading: games === null };
}
