'use client';

import { useState } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import { authClient } from '@/lib/auth-client';

/** Shown after signing up, or when signing in before confirming the email. */
export function ConfirmEmailNotice({ email }: { email: string }) {
  const { t } = useI18n();
  const copy = t.auth.confirmEmail;
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>(
    'idle',
  );

  async function resend() {
    setStatus('sending');
    try {
      const { error } = await authClient.sendVerificationEmail({ email });
      setStatus(error ? 'failed' : 'sent');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">
          {copy.title}
        </h1>
        <p className="text-base leading-relaxed text-ink-secondary">
          {copy.descriptionPrefix}{' '}
          <strong className="break-all font-semibold text-ink">{email}</strong>.{' '}
          {copy.descriptionSuffix}
        </p>
      </div>

      <div className="space-y-3 border-t border-line pt-5">
        <p className="text-sm text-ink-secondary">{copy.spamHint}</p>
        <button
          type="button"
          disabled={status === 'sending'}
          onClick={() => void resend()}
          className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-semibold text-ink transition hover:border-accent-bright/60 hover:bg-elevated disabled:cursor-wait disabled:opacity-60"
        >
          {status === 'sending' ? copy.resending : copy.resend}
        </button>
        <p
          role="status"
          className={`min-h-5 text-sm ${
            status === 'failed' ? 'text-status-dropped' : 'text-status-completed'
          }`}
        >
          {status === 'sent' ? copy.resent : null}
          {status === 'failed' ? copy.resendFailed : null}
        </p>
      </div>
    </div>
  );
}
