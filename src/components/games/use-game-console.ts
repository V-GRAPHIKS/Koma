'use client';

import { useEffect, useState } from 'react';
import type { GameConsole } from '@/lib/games/consoles';
import { getSteamGameConsole } from '@/lib/games/platforms';
import type { GameItem } from '@/types/games';

type Case = GameConsole | null;

/** The most that the API takes in one request. */
const MAX_IDS = 100;
const known = new Map<string, Case>();
const waiting = new Map<string, Set<(console: Case) => void>>();
let timer: ReturnType<typeof setTimeout> | null = null;

async function loadConsoles(ids: string[]): Promise<void> {
  let found: Record<string, Case> = {};
  let hasFailed = false;
  try {
    const response = await fetch(`/api/games/consoles?ids=${ids.join(',')}`);
    if (!response.ok) {
      throw new Error(`Consoles failed with HTTP ${response.status}.`);
    }
    ({ consoles: found } = (await response.json()) as {
      consoles: Record<string, Case>;
    });
  } catch {
    // The cases stay neutral, and the next ones to show ask again.
    hasFailed = true;
  }
  for (const id of ids) {
    const console = found[id] ?? null;
    if (!hasFailed) {
      known.set(id, console);
    }
    waiting.get(id)?.forEach((notify) => notify(console));
    waiting.delete(id);
  }
}

/** One request for all the cases that show at the same time. */
function askConsole(id: string, notify: (console: Case) => void) {
  const listeners = waiting.get(id) ?? new Set();
  listeners.add(notify);
  waiting.set(id, listeners);
  timer ??= setTimeout(() => {
    timer = null;
    // Sorted, so that the same library shares the same cached answer.
    const ids = [...waiting.keys()].sort((a, b) => Number(a) - Number(b));
    for (let start = 0; start < ids.length; start += MAX_IDS) {
      void loadConsoles(ids.slice(start, start + MAX_IDS));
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
export function useGameConsole(game: GameItem): Case {
  const { id, source, console } = game;
  const isMissing = console === undefined && source === 'igdb';
  const [loaded, setLoaded] = useState<{ id: string; console: Case }>();

  useEffect(() => {
    if (!isMissing || known.has(id)) {
      return;
    }
    return askConsole(id, (value) => setLoaded({ id, console: value }));
  }, [id, isMissing]);

  if (console !== undefined) {
    return console;
  }
  return source === 'steam'
    ? getSteamGameConsole(id)
    : (known.get(id) ?? (loaded?.id === id ? loaded.console : null));
}
