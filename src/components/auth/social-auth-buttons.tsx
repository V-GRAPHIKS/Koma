'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import { authClient } from '@/lib/auth-client';
import type { SignInMethods } from '@/lib/auth/sign-in-methods';

type SocialProvider = 'google' | 'discord';

const PROVIDERS: readonly SocialProvider[] = ['google', 'discord'];

const GOOGLE_SIGN_UP_URL = 'https://accounts.google.com/signup';

export function ProviderIcon({ provider }: { provider: SocialProvider }) {
  if (provider === 'discord') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-[18px] w-[18px] shrink-0"
      >
        <path
          fill="#7983F5"
          d="M20.317 4.3698a19.7913 19.7913 0 0 0-4.8851-1.5152.0741.0741 0 0 0-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 0 0-.0785-.037 19.7363 19.7363 0 0 0-4.8852 1.515.0699.0699 0 0 0-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 0 0 .0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 0 0 .0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 0 0-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 0 1-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 0 1 .0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 0 1 .0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 0 1-.0066.1276 12.2986 12.2986 0 0 1-1.873.8914.0766.0766 0 0 0-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 0 0 .0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 0 0 .0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 0 0-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189z"
        />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29a11.996 11.996 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function SocialAuthButtons({
  methods,
  disabled = false,
  onError,
}: {
  methods: SignInMethods;
  disabled?: boolean;
  onError: (message: string) => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const copy = t.auth.social;
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const providers = PROVIDERS.filter((provider) => methods[provider]);

  if (providers.length === 0) {
    return null;
  }

  async function signIn(provider: SocialProvider) {
    setPending(provider);
    try {
      if (methods.previewAccount) {
        const { error } = await authClient.signIn.email(methods.previewAccount);
        if (!error) {
          router.push('/library');
          router.refresh();
          return;
        }
        throw new Error('The preview account was refused.');
      }
      const { error } = await authClient.signIn.social({
        provider,
        callbackURL: '/library',
        errorCallbackURL: `/login?oauth_error=${provider}`,
      });
      if (!error) {
        // The browser is on its way to the provider.
        return;
      }
    } catch {
      // Same message as a refused request.
    }
    onError(copy.genericError);
    setPending(null);
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        {providers.map((provider) => (
          <button
            key={provider}
            type="button"
            disabled={disabled || pending !== null}
            onClick={() => void signIn(provider)}
            className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-line-strong bg-elevated px-4 text-sm font-semibold leading-none whitespace-nowrap text-ink shadow-xs transition hover:border-accent-bright/60 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <ProviderIcon provider={provider} />
            <span>
              {pending === provider
                ? copy.redirecting
                : copy.continueWith[provider]}
            </span>
          </button>
        ))}
      </div>

      {methods.google ? (
        <p className="text-center text-xs leading-relaxed text-ink-secondary">
          {copy.noGmail}{' '}
          <a
            href={GOOGLE_SIGN_UP_URL}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-accent-bright transition hover:underline"
          >
            {copy.noGmailLink}
          </a>
        </p>
      ) : null}

      {methods.password ? (
        <div className="relative flex items-center gap-3">
          <div className="h-px flex-1 bg-line" aria-hidden="true" />
          <span className="text-xs font-medium text-ink-muted">
            {copy.divider}
          </span>
          <div className="h-px flex-1 bg-line" aria-hidden="true" />
        </div>
      ) : null}
    </div>
  );
}
