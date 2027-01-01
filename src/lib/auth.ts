import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { and, eq, isNotNull, sql } from 'drizzle-orm';
import { io } from 'next/cache';
import { headers } from 'next/headers';
import { cache } from 'react';
import { db } from '@/db';
import { accounts, sessions, users, verifications } from '@/db/schema';
import {
  buildSocialProviders,
  isPasswordAuthEnabled,
} from '@/lib/auth/sign-in-methods';
import {
  buildUsernameBase,
  resolveAvailableUsername,
  USERNAME_REGEX,
} from '@/lib/auth/username';
import {
  isEmailConfigured,
  sendExistingAccountEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from '@/lib/email/email';
import { randomPreset } from '@/lib/profile-images';

async function isUsernameTaken(candidate: string): Promise<boolean> {
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.username}) = lower(${candidate})`)
    .limit(1);

  return existing.length > 0;
}

function normalizeOrigin(rawValue: string | undefined): string | null {
  const trimmed = rawValue?.trim();
  if (!trimmed) {
    return null;
  }

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    return new URL(withProtocol).origin;
  } catch {
    return null;
  }
}

function resolveTrustedOrigins(): string[] {
  const origins = new Set<string>();
  const candidates = [
    process.env.BETTER_AUTH_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  ];

  for (const candidate of candidates) {
    const origin = normalizeOrigin(candidate);
    if (origin) {
      origins.add(origin);
    }
  }

  if (process.env.NODE_ENV !== 'production' || origins.size === 0) {
    origins.add('http://localhost:3000');
  }

  return Array.from(origins);
}

export interface AuthSessionUser {
  id: string;
  username: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  bio: string | null;
  isPrivate: boolean;
}

export interface AuthSession {
  user: AuthSessionUser;
  session: {
    id: string;
    expiresAt: Date;
  };
}

/** The login page sends whoever is signed in to the library. */
const EMAIL_CONFIRMED_PATH = '/login?confirmed=1';

export const auth = betterAuth({
  trustedOrigins: resolveTrustedOrigins(),
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user: users,
      session: sessions,
      account: accounts,
      verification: verifications,
    },
  }),
  emailAndPassword: {
    enabled: isPasswordAuthEnabled(),
    revokeSessionsOnPasswordReset: true,
    requireEmailVerification: isEmailConfigured(),
    async sendResetPassword({ user, url }) {
      await sendPasswordResetEmail({ to: user.email, name: user.name, url });
    },
    // The link only reaches whoever owns the mailbox, so it confirms the email.
    async onPasswordReset({ user }) {
      await db
        .update(users)
        .set({ emailVerified: true })
        .where(eq(users.id, user.id));
    },
    async onExistingUserSignUp({ user }) {
      await sendExistingAccountEmail({ to: user.email, name: user.name });
    },
  },
  emailVerification: {
    sendOnSignUp: isEmailConfigured(),
    // Accounts created before this existed confirm on their next sign-in.
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: 24 * 60 * 60,
    async sendVerificationEmail({ user, url }) {
      const link = new URL(url);
      link.searchParams.set('callbackURL', EMAIL_CONFIRMED_PATH);
      await sendVerificationEmail({
        to: user.email,
        name: user.name,
        url: link.toString(),
      });
    },
  },
  socialProviders: buildSocialProviders(),
  account: {
    accountLinking: {
      enabled: true,
      // Otherwise someone could register another person's email and keep access
      // after the owner signs in with Google or Discord.
      requireLocalEmailVerified: true,
    },
  },
  user: {
    fields: {
      image: 'avatarUrl',
    },
    deleteUser: {
      enabled: true,
    },
    additionalFields: {
      username: {
        type: 'string',
        required: false,
        unique: true,
        input: true,
      },
      bio: {
        type: 'string',
        required: false,
        input: false,
      },
      isPrivate: {
        type: 'boolean',
        required: false,
        input: false,
      },
      coverUrl: {
        type: 'string',
        required: false,
        input: false,
        returned: false,
      },
    },
  },
  advanced: {
    database: {
      generateId: 'uuid',
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          // Accounts without a photo of their own start with a preset.
          const image = user.image || randomPreset('avatar');
          const coverUrl = randomPreset('cover');
          const rawUsername =
            typeof user.username === 'string' ? user.username.trim() : '';

          if (rawUsername.length > 0) {
            if (!USERNAME_REGEX.test(rawUsername)) {
              throw new APIError('BAD_REQUEST', {
                message:
                  'O username deve ter entre 3 e 30 caracteres e conter apenas letras, números, "_" ou "-".',
              });
            }

            if (await isUsernameTaken(rawUsername)) {
              throw new APIError('CONFLICT', {
                message: 'Este username já está em uso.',
              });
            }

            return {
              data: {
                ...user,
                image,
                coverUrl,
                username: rawUsername,
              },
            };
          }

          const baseUsername = buildUsernameBase(user.name);
          const generatedUsername = await resolveAvailableUsername(
            baseUsername,
            isUsernameTaken,
          );

          return {
            data: {
              ...user,
              image,
              coverUrl,
              username: generatedUsername,
            },
          };
        },
      },
      update: {
        before: async (user) => {
          // Only PATCH /api/profile changes it, with its checks and time limit.
          if ('username' in user && user.username !== undefined) {
            throw new APIError('BAD_REQUEST', {
              message: 'O username só pode ser alterado nas definições.',
            });
          }
        },
      },
    },
  },
  plugins: [nextCookies()],
});

async function resolveSessionFromHeaders(
  headersList: Headers,
): Promise<AuthSession | null> {
  try {
    const result = await auth.api.getSession({
      headers: headersList,
    });

    if (!result?.session || !result.user) {
      return null;
    }

    const { user, session } = result;
    const username = typeof user.username === 'string' ? user.username : '';
    const bio = typeof user.bio === 'string' ? user.bio : null;

    if (!user.id || !username) {
      return null;
    }

    return {
      user: {
        id: user.id,
        username,
        name: user.name,
        email: user.email,
        avatarUrl: user.image ?? null,
        bio,
        isPrivate: user.isPrivate === true,
      },
      session: {
        id: session.id,
        expiresAt: new Date(session.expiresAt),
      },
    };
  } catch {
    return null;
  }
}

const getCachedRequestSession = cache(async (): Promise<AuthSession | null> => {
  try {
    const requestHeaders = await headers();
    // Better Auth reads the clock, which must not happen while prerendering.
    await io();
    return await resolveSessionFromHeaders(requestHeaders);
  } catch {
    return null;
  }
});

export async function userHasCredentialPassword(
  userId: string,
): Promise<boolean> {
  const trimmedId = userId.trim();
  if (!trimmedId) {
    return false;
  }

  try {
    const rows = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(
        and(
          eq(accounts.userId, trimmedId),
          eq(accounts.providerId, 'credential'),
          isNotNull(accounts.password),
        ),
      )
      .limit(1);

    return rows.length > 0;
  } catch {
    return false;
  }
}

export async function getSessionFromHeaders(
  headersList?: Headers,
): Promise<AuthSession | null> {
  if (headersList !== undefined) {
    return resolveSessionFromHeaders(headersList);
  }

  return getCachedRequestSession();
}
