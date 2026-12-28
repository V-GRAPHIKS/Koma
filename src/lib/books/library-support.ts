/**
 * Whether books can be saved to a library. The database must know the type
 * "book" first (migration 0010), so it stays off unless the environment says so.
 */
export const BOOKS_IN_LIBRARY: boolean =
  process.env.NEXT_PUBLIC_BOOKS_IN_LIBRARY === 'true';
