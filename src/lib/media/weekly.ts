const DAY_S = 24 * 60 * 60;
const WEEK_S = 7 * DAY_S;
/** 1 January 1970 was a Thursday, and weeks start on Monday. */
const MONDAY_OFFSET_S = 3 * DAY_S;
/** How many weeks until the same titles may come back. */
const ROUNDS = 3;

/** The number of the week, which changes on Monday at 00:00 UTC. */
export function getWeek(now: Date): number {
  return Math.floor((now.getTime() / 1000 + MONDAY_OFFSET_S) / WEEK_S);
}

/** A day at most, and never past Monday, so that the new week shows on time. */
export function getWeeklyCacheLife(now: Date) {
  const elapsed = (Math.floor(now.getTime() / 1000) + MONDAY_OFFSET_S) % WEEK_S;
  return {
    stale: 300,
    revalidate: Math.min(DAY_S, Math.max(60, WEEK_S - elapsed)),
    expire: WEEK_S,
  };
}

/** FNV-1a: the same text always gives the same number. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    value = Math.imul(value ^ text.charCodeAt(index), 0x01000193);
  }
  return value >>> 0;
}

/**
 * Puts first the titles whose turn it is this week. The popular lists barely
 * change from one week to the next, so each title waits for its own round:
 * nobody sees the same ones two weeks in a row while there are others, and
 * a title that enters or leaves the list does not move the rest.
 */
export function orderForWeek<T>(
  items: readonly T[],
  week: number,
  getId: (item: T) => string,
): T[] {
  return items
    .map((item) => {
      const id = getId(item);
      return {
        item,
        wait: (((hash(id) - week) % ROUNDS) + ROUNDS) % ROUNDS,
        order: hash(`${week}:${id}`),
      };
    })
    .sort((a, b) => a.wait - b.wait || a.order - b.order)
    .map(({ item }) => item);
}
