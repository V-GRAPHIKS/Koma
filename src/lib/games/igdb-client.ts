import { z } from 'zod';

const TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
const API_URL = 'https://api.igdb.com/v4';
const TIMEOUT_MS = 8000;
/** IGDB accepts 4 requests per second. */
const MIN_GAP_MS = 260;
const RETRY_DELAY_MS = 600;
const MAX_ATTEMPTS = 3;
/** A token lasts about two months: a new one is asked for a day before. */
const TOKEN_MARGIN_MS = 24 * 60 * 60 * 1000;

const tokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number(),
});

let token: { value: string; expiresAt: number } | null = null;
let pendingToken: Promise<string> | null = null;
let nextSlot = 0;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function getCredentials() {
  const clientId = process.env.TWITCH_CLIENT_ID;
  const clientSecret = process.env.TWITCH_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('IGDB credentials are not configured.');
  }
  return { clientId, clientSecret };
}

async function requestToken(): Promise<string> {
  const { clientId, clientSecret } = getCredentials();
  // In the body, so that the secret never shows in an address.
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'client_credentials',
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Twitch sign-in failed with HTTP ${response.status}.`);
  }
  const data = tokenSchema.parse(await response.json());
  token = {
    value: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000 - TOKEN_MARGIN_MS,
  };
  return data.access_token;
}

async function getToken(): Promise<string> {
  if (token && token.expiresAt > Date.now()) {
    return token.value;
  }
  pendingToken ??= requestToken().finally(() => {
    pendingToken = null;
  });
  return pendingToken;
}

/** Spaces the requests of this server out, to stay under the limit. */
async function waitForSlot(): Promise<void> {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  nextSlot = slot + MIN_GAP_MS;
  if (slot > now) {
    await wait(slot - now);
  }
}

/** Runs one Apicalypse query. Throws when IGDB fails. */
export async function queryIgdb(
  endpoint: string,
  body: string,
): Promise<unknown[]> {
  const { clientId } = getCredentials();

  for (let attempt = 1; ; attempt += 1) {
    const accessToken = await getToken();
    await waitForSlot();
    const response = await fetch(`${API_URL}/${endpoint}`, {
      method: 'POST',
      headers: {
        'Client-ID': clientId,
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) {
      return z.array(z.unknown()).parse(await response.json());
    }
    const canRetry = response.status === 401 || response.status === 429;
    if (!canRetry || attempt >= MAX_ATTEMPTS) {
      throw new Error(`IGDB failed with HTTP ${response.status}.`);
    }
    if (response.status === 401) {
      token = null;
    } else {
      await wait(RETRY_DELAY_MS * attempt);
    }
  }
}
