'use client';

import { useEffect, useState } from 'react';
import { getSteamGamePlatform } from '@/lib/games/platforms';
import type { GameItem, GamePlatform } from '@/types/games';

type Platform = GamePlatform | null;

/** The most that the API takes in one request. */
const MAX_IDS = 100;
const known = new Map<string, Platform>();
const waiting = new Map<string, Set<(platform: Platform) => void>>();
let timer: ReturnType<typeof setTimeout> | null = null;

async function loadPlatforms(ids: string[]): Promise<void> {
  let found: Record<string, Platform> = {};
  let hasFailed = false;
  try {
    const response = await fetch(`/api/games/platforms?ids=${ids.join(',')}`);
    if (!response.ok) {
      throw new Error(`Platforms failed with HTTP ${response.status}.`);
    }
    ({ platforms: found } = (await response.json()) as {
      platforms: Record<string, Platform>;
    });
  } catch {
    // The cases stay neutral, and the next ones to show ask again.
    hasFailed = true;
  }
  for (const id of ids) {
    const platform = found[id] ?? null;
    if (!hasFailed) {
      known.set(id, platform);
    }
    waiting.get(id)?.forEach((notify) => notify(platform));
    waiting.delete(id);
  }
}

/** One request for all the cases that show at the same time. */
function askPlatform(id: string, notify: (platform: Platform) => void) {
  const listeners = waiting.get(id) ?? new Set();
  listeners.add(notify);
  waiting.set(id, listeners);
  timer ??= setTimeout(() => {
    timer = null;
    // Sorted, so that the same library shares the same cached answer.
    const ids = [...waiting.keys()].sort((a, b) => Number(a) - Number(b));
    for (let start = 0; start < ids.length; start += MAX_IDS) {
      void loadPlatforms(ids.slice(start, start + MAX_IDS));
    }
  }, 50);
  return () => {
    listeners.delete(notify);
  };
}

/**
 * Where a game first came out. The library does not save it, so the games that
 * come from there ask for it.
 */
export function useGamePlatform(game: GameItem): Platform {
  const { id, source, platform } = game;
  const isMissing = platform === undefined && source === 'igdb';
  const [loaded, setLoaded] = useState<{ id: string; platform: Platform }>();

  useEffect(() => {
    if (!isMissing || known.has(id)) {
      return;
    }
    return askPlatform(id, (value) => setLoaded({ id, platform: value }));
  }, [id, isMissing]);

  if (platform !== undefined) {
    return platform;
  }
  return source === 'steam'
    ? getSteamGamePlatform(id)
    : (known.get(id) ?? (loaded?.id === id ? loaded.platform : null));
}
