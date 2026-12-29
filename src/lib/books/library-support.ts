/**
 * Whether books can be saved to a library. On since migration 0010 ran in
 * production; "false" turns it off.
 */
export const BOOKS_IN_LIBRARY: boolean =
  process.env.NEXT_PUBLIC_BOOKS_IN_LIBRARY !== 'false';
