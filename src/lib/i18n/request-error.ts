import type { Dictionary } from './types';

/**
 * Server and sign-in messages exist in one language only, so the text shown
 * comes from the dictionaries, never from the response.
 */
export function getRequestError(
  status: number | undefined,
  fallback: string,
  t: Dictionary,
): string {
  return status === 429 ? t.common.tooManyRequests : fallback;
}
