import { useSyncExternalStore } from 'react';
import type { NotificationCountsDTO } from '@/types/media';

const POLL_MS = 60_000;
const NONE: NotificationCountsDTO = { unreadMessages: 0, friendRequests: 0 };

// Shared by everything on the page that shows a count, so there is one check.
let counts = NONE;
let latestLoad = 0;
let intervalId: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function setCounts(next: NotificationCountsDTO): void {
  if (
    next.unreadMessages === counts.unreadMessages &&
    next.friendRequests === counts.friendRequests
  ) {
    return;
  }
  counts = next;
  listeners.forEach((listener) => listener());
}

async function load(): Promise<void> {
  if (document.visibilityState !== 'visible') {
    return;
  }
  latestLoad += 1;
  const thisLoad = latestLoad;
  try {
    const response = await fetch('/api/notifications');
    const next = response.ok
      ? ((await response.json()) as NotificationCountsDTO)
      : null;
    // An older answer must not undo a newer one.
    if (thisLoad !== latestLoad) {
      return;
    }
    if (next) {
      setCounts(next);
    } else if (response.status === 401) {
      setCounts(NONE);
    }
  } catch {
    // Only a badge: the next check tries again.
  }
}

const refresh = () => void load();

/** Counts again, after a conversation was read or a request answered. */
export function refreshNotifications(): void {
  if (listeners.size > 0) {
    refresh();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    refresh();
    intervalId = setInterval(refresh, POLL_MS);
    document.addEventListener('visibilitychange', refresh);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', refresh);
    }
  };
}

/**
 * Unread messages and friend requests waiting for the signed-in user, checked
 * while the tab is visible.
 */
export function useNotifications(): NotificationCountsDTO {
  return useSyncExternalStore(
    subscribe,
    () => counts,
    () => NONE,
  );
}
