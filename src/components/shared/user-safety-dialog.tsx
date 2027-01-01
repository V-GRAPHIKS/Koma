'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import { updateRelationship } from '@/components/shared/friend-request';
import { useDialogScroll } from '@/components/shared/use-dialog-scroll';
import { REPORT_REASONS, type ReportReason } from '@/lib/report-reasons';
import { MAX_REPORT_DETAILS_LENGTH } from '@/lib/validation/support';

type Step = 'menu' | 'clear' | 'report' | 'block' | 'sent';

const BUTTON_CLASSES =
  'inline-flex h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright disabled:cursor-wait disabled:opacity-60';
const SECONDARY_CLASSES =
  'border border-line-strong bg-surface text-ink hover:bg-elevated';
const DANGER_CLASSES =
  'border border-status-dropped/50 bg-status-dropped-soft text-status-dropped hover:bg-status-dropped hover:text-canvas';

/**
 * Three-dot button to report or block someone, and to clear the conversation
 * when there is one. Needs a signed-in viewer.
 */
export function UserSafetyDialog({
  username,
  isBlocked = false,
  isChat = false,
  onBlocked,
  onClearChat,
}: {
  username: string;
  isBlocked?: boolean;
  /** Opened from a conversation, which has more options than a profile. */
  isChat?: boolean;
  onBlocked: () => void;
  /** Left out when there is nothing to clear. */
  onClearChat?: () => Promise<void>;
}) {
  const { t } = useI18n();
  const copy = t.safety;
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<Step>('menu');
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  useDialogScroll(isOpen);

  function open() {
    setStep('menu');
    setReason(null);
    setDetails('');
    setHasFailed(false);
    setIsOpen(true);
    dialogRef.current?.showModal();
  }

  function goTo(next: Step) {
    setHasFailed(false);
    setStep(next);
  }

  async function run(action: () => Promise<void>) {
    setIsSaving(true);
    setHasFailed(false);
    try {
      await action();
    } catch {
      setHasFailed(true);
    } finally {
      setIsSaving(false);
    }
  }

  const block = () =>
    run(async () => {
      await updateRelationship(username, 'block');
      dialogRef.current?.close();
      onBlocked();
    });

  const clearChat = () =>
    run(async () => {
      await onClearChat?.();
      dialogRef.current?.close();
    });

  function report(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const response = await fetch(
        `/api/reports/${encodeURIComponent(username)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason, details }),
        },
      );
      if (!response.ok) {
        throw new Error(`Report failed with HTTP ${response.status}.`);
      }
      setStep('sent');
    });
  }

  const title = {
    menu: isChat ? copy.chatTitle : copy.title,
    clear: copy.clearTitle,
    report: `${copy.reportTitle} @${username}`,
    block: `${copy.blockTitle} @${username}`,
    sent: copy.sentTitle,
  }[step];

  const openLabel = isChat ? copy.chatTitle : copy.open;

  const error = hasFailed ? (
    <p role="alert" className="text-sm font-medium text-status-dropped">
      {copy.failed}
    </p>
  ) : null;

  const renderOption = (next: Step, label: string, hint: string) => (
    <button
      type="button"
      onClick={() => goTo(next)}
      className="block w-full rounded-xl border border-line-strong bg-elevated/60 p-4 text-left transition hover:border-accent-bright/60 hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
    >
      <span className="block text-base font-semibold text-ink">{label}</span>
      <span className="mt-1 block text-sm leading-relaxed text-ink-secondary">
        {hint}
      </span>
    </button>
  );

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label={openLabel}
        title={openLabel}
        aria-haspopup="dialog"
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-surface text-ink transition hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="currentColor"
          className="h-4 w-4"
        >
          <circle cx="3" cy="8" r="1.4" />
          <circle cx="8" cy="8" r="1.4" />
          <circle cx="13" cy="8" r="1.4" />
        </svg>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={() => setIsOpen(false)}
        onClick={(event) => {
          // Only the backdrop: everything visible is inside the panel.
          if (event.target === event.currentTarget) {
            event.currentTarget.close();
          }
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line-strong bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/75"
      >
        <div data-dialog-scroll className="max-h-[85dvh] space-y-5 overflow-y-auto p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <h2
              id={titleId}
              className="min-w-0 break-words pt-1.5 font-display text-xl font-bold tracking-tight"
            >
              {title}
            </h2>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label={copy.close}
              className="-mr-2 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl text-ink-secondary transition hover:bg-elevated hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
            >
              ×
            </button>
          </div>

          {step === 'menu' ? (
            <div className="space-y-3">
              {onClearChat
                ? renderOption('clear', copy.clear, copy.clearHint)
                : null}
              {renderOption('report', copy.report, copy.reportHint)}
              {isBlocked
                ? null
                : renderOption('block', copy.block, copy.blockHint)}
            </div>
          ) : null}

          {step === 'clear' ? (
            <div className="space-y-5">
              <p className="text-base leading-relaxed text-ink-secondary">
                {copy.clearWarning}
              </p>
              {error}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => goTo('menu')}
                  className={`${BUTTON_CLASSES} ${SECONDARY_CLASSES}`}
                >
                  {copy.cancel}
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void clearChat()}
                  className={`${BUTTON_CLASSES} ${DANGER_CLASSES}`}
                >
                  {copy.clearConfirm}
                </button>
              </div>
            </div>
          ) : null}

          {step === 'report' ? (
            <form onSubmit={report} className="space-y-5">
              <fieldset className="space-y-1">
                <legend className="mb-2 text-sm font-semibold text-ink-secondary">
                  {copy.reasonLabel}
                </legend>
                {REPORT_REASONS.map((option) => (
                  <label
                    key={option}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-base transition hover:bg-elevated has-checked:bg-accent-soft"
                  >
                    <input
                      type="radio"
                      name="reason"
                      required
                      checked={reason === option}
                      onChange={() => setReason(option)}
                      className="h-4 w-4 accent-accent-bright"
                    />
                    {copy.reasons[option]}
                  </label>
                ))}
              </fieldset>
              <label className="block space-y-2">
                <span className="block text-sm font-semibold text-ink-secondary">
                  {copy.detailsLabel}
                </span>
                <textarea
                  value={details}
                  onChange={(event) => setDetails(event.target.value)}
                  maxLength={MAX_REPORT_DETAILS_LENGTH}
                  rows={3}
                  placeholder={copy.detailsPlaceholder}
                  className="block w-full resize-y rounded-xl border border-line-strong bg-canvas px-3.5 py-3 text-base text-ink placeholder:text-ink-muted focus:border-accent-bright focus:outline-none focus:ring-2 focus:ring-accent-bright/30"
                />
              </label>
              {error}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => goTo('menu')}
                  className={`${BUTTON_CLASSES} ${SECONDARY_CLASSES}`}
                >
                  {copy.back}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className={`${BUTTON_CLASSES} bg-accent text-accent-ink hover:bg-accent-hover`}
                >
                  {isSaving ? copy.sending : copy.send}
                </button>
              </div>
            </form>
          ) : null}

          {step === 'block' ? (
            <div className="space-y-5">
              <p className="text-base leading-relaxed text-ink-secondary">
                {copy.blockHint}
              </p>
              {error}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => goTo('menu')}
                  className={`${BUTTON_CLASSES} ${SECONDARY_CLASSES}`}
                >
                  {copy.cancel}
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void block()}
                  className={`${BUTTON_CLASSES} ${DANGER_CLASSES}`}
                >
                  {copy.blockConfirm}
                </button>
              </div>
            </div>
          ) : null}

          {step === 'sent' ? (
            <div className="space-y-5">
              <p
                role="status"
                className="text-base leading-relaxed text-ink-secondary"
              >
                {copy.sentHint}
              </p>
              <div className="grid grid-cols-2 gap-3">
                {isBlocked ? null : (
                  <button
                    type="button"
                    onClick={() => goTo('block')}
                    className={`${BUTTON_CLASSES} ${DANGER_CLASSES}`}
                  >
                    {copy.block}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dialogRef.current?.close()}
                  className={`${BUTTON_CLASSES} ${SECONDARY_CLASSES}`}
                >
                  {copy.close}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </dialog>
    </>
  );
}
