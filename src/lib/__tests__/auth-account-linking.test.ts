import { memoryAdapter } from 'better-auth/adapters/memory';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown>;

const store = vi.hoisted(() => {
  process.env.GOOGLE_CLIENT_ID = 'test-client-id';
  process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
  process.env.BETTER_AUTH_URL = 'http://localhost:3000';
  process.env.BETTER_AUTH_SECRET = 'test-secret-with-at-least-32-characters';

  return {
    user: [] as Record<string, unknown>[],
    session: [] as Record<string, unknown>[],
    account: [] as Record<string, unknown>[],
    verification: [] as Record<string, unknown>[],
    resetUrls: [] as string[],
  };
});

// The real auth configuration runs against an in-memory adapter.
vi.mock('better-auth/adapters/drizzle', () => ({
  drizzleAdapter: () => memoryAdapter(store),
}));

// Direct queries made by the auth module: username lookup and the
// post-reset update, which always targets the single user in these tests.
vi.mock('@/db', () => ({
  db: {
    select: () => ({
      from: () => ({ where: () => ({ limit: async () => [] }) }),
    }),
    update: () => ({
      set: (values: Row) => ({
        where: async () => {
          store.user.forEach((row) => Object.assign(row, values));
        },
      }),
    }),
  },
}));

vi.mock('@/lib/email/resend', () => ({
  sendPasswordResetEmail: async ({ resetUrl }: { resetUrl: string }) => {
    store.resetUrls.push(resetUrl);
  },
}));

const { auth } = await import('@/lib/auth');

const BASE = 'http://localhost:3000';
const EMAIL = 'person@example.com';
const PASSWORD = 'first-password-123';

function encode(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

async function signInWithGoogle(profile: Row) {
  const start = await auth.handler(
    new Request(`${BASE}/api/auth/sign-in/social`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: BASE },
      body: JSON.stringify({
        provider: 'google',
        callbackURL: '/library',
        errorCallbackURL: '/login?oauth_error=1',
      }),
    }),
  );
  const { url } = (await start.json()) as { url: string };
  const state = new URL(url).searchParams.get('state');
  const cookie = start.headers
    .getSetCookie()
    .map((entry) => entry.split(';')[0])
    .join('; ');

  const idToken = `${encode({ alg: 'RS256' })}.${encode(profile)}.signature`;
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json({
        access_token: 'access-token',
        id_token: idToken,
        token_type: 'Bearer',
        expires_in: 3600,
      }),
    ),
  );

  const callback = await auth.handler(
    new Request(`${BASE}/api/auth/callback/google?code=code&state=${state}`, {
      headers: { cookie },
    }),
  );
  return callback.headers.get('location') ?? '';
}

function googleProfile(overrides: Row = {}): Row {
  return {
    sub: 'google-user-1',
    email: EMAIL,
    email_verified: true,
    name: 'Person',
    ...overrides,
  };
}

async function signUp() {
  await auth.api.signUpEmail({
    body: { email: EMAIL, password: PASSWORD, name: 'Person' },
  });
}

async function resetPassword(newPassword: string) {
  await auth.api.requestPasswordReset({
    body: { email: EMAIL, redirectTo: `${BASE}/reset-password` },
  });
  const token = new URL(store.resetUrls.at(-1) ?? '').pathname.split('/').pop();
  await auth.api.resetPassword({ body: { token, newPassword } });
}

const providers = () => store.account.map((row) => row.providerId).sort();

describe('Google account linking', () => {
  beforeEach(() => {
    Object.values(store).forEach((rows) => rows.splice(0));
    vi.unstubAllGlobals();
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('does not link Google to a password account with an unverified email', async () => {
    await signUp();
    const sessionsBefore = store.session.length;

    const location = await signInWithGoogle(googleProfile());

    expect(location).toContain('error=account_not_linked');
    expect(providers()).toEqual(['credential']);
    expect(store.session).toHaveLength(sessionsBefore);
    expect(store.user[0]?.emailVerified).toBe(false);
  });

  it('links Google after a password reset, which replaces the old password and sessions', async () => {
    await signUp();
    const oldSessionIds = store.session.map((row) => row.id);

    await resetPassword('second-password-456');

    expect(store.user[0]?.emailVerified).toBe(true);
    expect(store.session.map((row) => row.id)).not.toEqual(
      expect.arrayContaining(oldSessionIds),
    );
    await expect(
      auth.api.signInEmail({ body: { email: EMAIL, password: PASSWORD } }),
    ).rejects.toThrow();

    const location = await signInWithGoogle(googleProfile());

    expect(location).toBe('/library');
    expect(providers()).toEqual(['credential', 'google']);
    expect(store.user).toHaveLength(1);
  });

  it('does not link when Google reports the email as unverified', async () => {
    await signUp();
    await resetPassword('second-password-456');

    const location = await signInWithGoogle(
      googleProfile({ email_verified: false }),
    );

    expect(location).toContain('error=account_not_linked');
    expect(providers()).toEqual(['credential']);
  });

  it('keeps accounts that were already linked working', async () => {
    await signInWithGoogle(googleProfile());
    Object.assign(store.user[0] as Row, { emailVerified: false });

    const location = await signInWithGoogle(googleProfile());

    expect(location).toBe('/library');
    expect(store.user).toHaveLength(1);
    expect(providers()).toEqual(['google']);
  });
});
