'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import {
  isTurnstileClientEnabled,
  TurnstileWidget,
} from '@/components/auth/turnstile-widget';
import { useI18n } from '@/components/providers/preferences-provider';
import { KomaLogo } from '@/components/shared/koma-logo';
import { LocaleControls } from '@/components/shared/locale-controls';
import { SiteFooterLinks } from '@/components/shared/site-footer-links';
import {
  MAX_SUPPORT_MESSAGE_LENGTH,
  supportMessageSchema,
} from '@/lib/validation/support';
import type { ApiErrorResponse } from '@/types/media';

const FIELD_CLASSES =
  'block w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-base text-ink placeholder:text-ink-muted transition focus:border-accent-bright focus:outline-none focus:ring-2 focus:ring-accent-bright/30';

export function SupportView() {
  const { t } = useI18n();
  const copy = t.support;
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isEmailRejected, setIsEmailRejected] = useState(false);
  const emailRef = useRef<HTMLInputElement | null>(null);

  function rejectEmail() {
    setIsEmailRejected(true);
    emailRef.current?.focus();
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!supportMessageSchema.shape.email.safeParse(email).success) {
      rejectEmail();
      return;
    }
    if (message.trim().length < 10) {
      setError(copy.tooShort);
      return;
    }
    if (isTurnstileClientEnabled() && !turnstileToken) {
      setError(t.auth.turnstile.requiredError);
      return;
    }

    setIsSending(true);
    try {
      const response = await fetch('/api/support', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(turnstileToken ? { 'x-turnstile-token': turnstileToken } : {}),
        },
        body: JSON.stringify({ email, message }),
      });
      if (response.status === 400) {
        const { error: refusal } = (await response.json()) as ApiErrorResponse;
        if (refusal.details?.email) {
          rejectEmail();
          return;
        }
      }
      if (!response.ok) {
        setError(response.status === 429 ? copy.tooMany : copy.failed);
        return;
      }
      setMessage('');
      setIsSent(true);
    } catch {
      setError(copy.failed);
    } finally {
      setIsSending(false);
      setTurnstileResetKey((key) => key + 1);
    }
  }

  const answers = [
    {
      question: copy.faqSignInQuestion,
      answer: copy.faqSignInAnswer,
      link: { href: '/login', label: copy.faqSignInLink },
    },
    { question: copy.faqReportQuestion, answer: copy.faqReportAnswer },
    { question: copy.faqDeleteQuestion, answer: copy.faqDeleteAnswer },
  ];

  return (
    <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href="/"
            aria-label="Koma"
            className="group inline-flex h-11 shrink-0 items-center"
          >
            <KomaLogo variant="full" size="md" />
          </Link>
          <LocaleControls />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl min-w-0 flex-1 content-start gap-12 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-16">
        <div className="min-w-0">
          <h1 className="font-display text-4xl font-extrabold tracking-tight">
            {copy.title}
          </h1>
          <p className="mt-3 max-w-prose text-base leading-relaxed text-ink-secondary">
            {copy.intro}
          </p>

          {isSent ? (
            <div
              role="status"
              className="mt-8 space-y-4 rounded-2xl border border-status-completed/35 bg-status-completed-soft p-6"
            >
              <h2 className="font-display text-xl font-bold">
                {copy.sentTitle}
              </h2>
              <p className="text-base text-ink-secondary">{copy.sentHint}</p>
              <button
                type="button"
                onClick={() => setIsSent(false)}
                className="inline-flex h-11 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-semibold transition hover:bg-elevated"
              >
                {copy.sendAnother}
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="mt-8 space-y-6"
            >
              <div className="space-y-2">
                <label
                  htmlFor="support-email"
                  className="block text-sm font-semibold"
                >
                  {copy.emailLabel}
                </label>
                <input
                  ref={emailRef}
                  id="support-email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setIsEmailRejected(false);
                  }}
                  placeholder={copy.emailPlaceholder}
                  aria-invalid={isEmailRejected}
                  aria-describedby={
                    isEmailRejected
                      ? 'support-email-error support-email-hint'
                      : 'support-email-hint'
                  }
                  className={`h-12 aria-invalid:border-status-dropped ${FIELD_CLASSES}`}
                />
                {isEmailRejected ? (
                  <p
                    id="support-email-error"
                    role="alert"
                    className="text-sm font-medium text-status-dropped"
                  >
                    {copy.emailInvalid}
                  </p>
                ) : null}
                <p
                  id="support-email-hint"
                  className="text-sm text-ink-secondary"
                >
                  {copy.emailHint}
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="support-message"
                  className="block text-sm font-semibold"
                >
                  {copy.messageLabel}
                </label>
                <textarea
                  id="support-message"
                  required
                  rows={6}
                  maxLength={MAX_SUPPORT_MESSAGE_LENGTH}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder={copy.messagePlaceholder}
                  className={`resize-y py-3 leading-relaxed ${FIELD_CLASSES}`}
                />
              </div>

              <TurnstileWidget
                onTokenChange={setTurnstileToken}
                resetKey={turnstileResetKey}
              />

              {error ? (
                <p
                  role="alert"
                  className="text-sm font-medium text-status-dropped"
                >
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={isSending}
                className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-accent px-6 text-base font-semibold text-accent-ink transition hover:bg-accent-hover disabled:cursor-wait disabled:opacity-60 sm:w-auto"
              >
                {isSending ? copy.sending : copy.send}
              </button>
            </form>
          )}
        </div>

        <section className="min-w-0 lg:pt-2">
          <h2 className="font-display text-xl font-bold tracking-tight">
            {copy.faqTitle}
          </h2>
          <dl className="mt-4 divide-y divide-line border-y border-line">
            {answers.map((item) => (
              <div key={item.question} className="py-5">
                <dt className="text-base font-semibold">{item.question}</dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  {item.answer}
                  {item.link ? (
                    <>
                      {' '}
                      <Link
                        href={item.link.href}
                        className="font-semibold text-accent-bright underline-offset-4 hover:underline"
                      >
                        {item.link.label}
                      </Link>
                    </>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 px-4 py-4 text-sm text-ink-muted sm:px-6">
          <span>{t.landing.footer.copyright}</span>
          <SiteFooterLinks />
        </div>
      </footer>
    </div>
  );
}
