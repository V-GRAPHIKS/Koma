import { isEmailConfigured } from '@/lib/email/smtp';

export interface SignInMethods {
  google: boolean;
  discord: boolean;
  password: boolean;
}

function readCredentials(provider: 'GOOGLE' | 'DISCORD') {
  const clientId = process.env[`${provider}_CLIENT_ID`]?.trim();
  const clientSecret = process.env[`${provider}_CLIENT_SECRET`]?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/**
 * Without a way to send emails nobody could confirm theirs or recover a
 * password, so production only offers it when SMTP is configured.
 */
export function isPasswordAuthEnabled(): boolean {
  return isEmailConfigured() || process.env.NODE_ENV !== 'production';
}

/**
 * Shows the sign-in pages as they look in production, without its keys. It only
 * changes what is on screen: the buttons do not sign in. Never in production.
 */
function isSignInPreview(): boolean {
  return (
    process.env.NODE_ENV !== 'production' &&
    process.env.PREVIEW_SOCIAL_SIGN_IN === 'true'
  );
}

export function getSignInMethods(): SignInMethods {
  if (isSignInPreview()) {
    return { google: true, discord: true, password: false };
  }
  return {
    google: readCredentials('GOOGLE') !== null,
    discord: readCredentials('DISCORD') !== null,
    password: isPasswordAuthEnabled(),
  };
}

interface DiscordAccount {
  avatar: string | null;
  email?: string | null;
  verified: boolean;
}

/** An unconfirmed address could be someone else's: no email, no account. */
export function mapDiscordAccount({ avatar, email, verified }: DiscordAccount) {
  return {
    email: verified && email ? email : undefined,
    // Discord's generic picture gives way to one of ours.
    ...(avatar === null ? { image: undefined } : {}),
  };
}

export function buildSocialProviders() {
  const google = readCredentials('GOOGLE');
  const discord = readCredentials('DISCORD');

  return {
    ...(google
      ? { google: { ...google, prompt: 'select_account' as const } }
      : {}),
    ...(discord
      ? { discord: { ...discord, mapProfileToUser: mapDiscordAccount } }
      : {}),
  };
}
