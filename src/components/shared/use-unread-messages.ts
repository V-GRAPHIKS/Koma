import { useEffect, useState } from 'react';

const POLL_MS = 60_000;
const CHANGED_EVENT = 'koma:unread-messages-changed';

/** Tells the badge to count again, after a conversation was read. */
export function refreshUnreadMessages(): void {
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

/** Unread messages of the signed-in user, checked while the tab is visible. */
export function useUnreadMessages(): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      try {
        const response = await fetch('/api/unread-messages', {
          signal: controller.signal,
        });
        if (response.ok) {
          setCount(((await response.json()) as { count: number }).count);
        }
      } catch {
        // Only a badge: the next check tries again.
      }
    };

    void load();
    const intervalId = setInterval(() => void load(), POLL_MS);
    const listener = () => void load();
    document.addEventListener('visibilitychange', listener);
    window.addEventListener(CHANGED_EVENT, listener);
    return () => {
      controller.abort();
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', listener);
      window.removeEventListener(CHANGED_EVENT, listener);
    };
  }, []);

  return count;
}
