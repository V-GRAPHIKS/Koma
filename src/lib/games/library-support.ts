/**
 * Whether games can be saved to a library. The database must know the source
 * "steam" and the type "game" first, so it stays off unless the environment
 * says so.
 */
export const GAMES_IN_LIBRARY: boolean =
  process.env.NEXT_PUBLIC_GAMES_IN_LIBRARY === 'true';
