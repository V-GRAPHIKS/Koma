import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildSocialProviders,
  getSignInMethods,
  mapDiscordAccount,
} from '../sign-in-methods';

const VARIABLES = [
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'DISCORD_CLIENT_ID',
  'DISCORD_CLIENT_SECRET',
  'SMTP_USER',
  'SMTP_PASSWORD',
];

describe('sign-in methods', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    for (const variable of VARIABLES) {
      vi.stubEnv(variable, '');
    }
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('offers a provider only with both of its credentials', () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'id');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secret');
    vi.stubEnv('DISCORD_CLIENT_ID', 'id');

    expect(getSignInMethods()).toEqual({
      google: true,
      discord: false,
      password: false,
    });
    expect(Object.keys(buildSocialProviders())).toEqual(['google']);
  });

  it('offers passwords in production only when emails can be sent', () => {
    expect(getSignInMethods().password).toBe(false);

    vi.stubEnv('SMTP_USER', 'koma@example.test');
    vi.stubEnv('SMTP_PASSWORD', 'app password');
    expect(getSignInMethods().password).toBe(true);
  });

  it('previews the production page only outside production', () => {
    vi.stubEnv('PREVIEW_SOCIAL_SIGN_IN', 'true');
    vi.stubEnv('PREVIEW_ACCOUNT_EMAIL', 'demo@koma.test');
    vi.stubEnv('PREVIEW_ACCOUNT_PASSWORD', 'made-up');
    expect(getSignInMethods()).toEqual({
      google: false,
      discord: false,
      password: false,
    });

    vi.stubEnv('NODE_ENV', 'development');
    expect(getSignInMethods()).toEqual({
      google: true,
      discord: true,
      password: false,
      previewAccount: { email: 'demo@koma.test', password: 'made-up' },
    });
  });

  it('withholds an unconfirmed Discord email, so no account is created', () => {
    const account = { avatar: 'hash', email: 'ana@example.test' };

    expect(mapDiscordAccount({ ...account, verified: true })).toEqual({
      email: 'ana@example.test',
    });
    expect(mapDiscordAccount({ ...account, verified: false }).email).toBe(
      undefined,
    );
    expect(
      mapDiscordAccount({ avatar: 'hash', email: null, verified: true }).email,
    ).toBe(undefined);
  });

  it('drops the generic Discord picture', () => {
    const mapped = mapDiscordAccount({
      avatar: null,
      email: 'ana@example.test',
      verified: true,
    });

    expect('image' in mapped && mapped.image === undefined).toBe(true);
  });
});
