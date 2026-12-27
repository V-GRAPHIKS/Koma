'use client';

import { useRef, useState } from 'react';
import {
  PROFILE_IMAGE_ACCEPT,
  prepareProfileImage,
} from '@/components/library/prepare-profile-image';
import { useI18n } from '@/components/providers/preferences-provider';
import {
  PROFILE_IMAGE_PRESETS,
  type ProfileImageKind,
} from '@/lib/profile-images';

/** `file` is a photo from this device that has not been uploaded yet. */
export interface ProfileImageChoice {
  url: string | null;
  file: Blob | null;
}

interface ProfileImagePickerProps {
  kind: ProfileImageKind;
  value: ProfileImageChoice;
  disabled: boolean;
  onChange: (choice: ProfileImageChoice) => void;
  children?: React.ReactNode;
}

export function ProfileImagePicker({
  kind,
  value,
  disabled,
  onChange,
  children,
}: ProfileImagePickerProps) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const labels = t.profileModal.images[kind];
  const isDisabled = disabled || isPreparing;

  function choose(choice: ProfileImageChoice) {
    setHasFailed(false);
    onChange(choice);
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Lets the same file be picked again.
    event.target.value = '';
    if (!file) {
      return;
    }

    setIsPreparing(true);
    try {
      const blob = await prepareProfileImage(file, kind);
      choose({ url: URL.createObjectURL(blob), file: blob });
    } catch {
      setHasFailed(true);
    } finally {
      setIsPreparing(false);
    }
  }

  return (
    <fieldset disabled={isDisabled} className="min-w-0 space-y-2.5">
      <legend className="sr-only">{labels.label}</legend>
      <div className="flex items-center justify-between gap-3">
        <span
          aria-hidden="true"
          className="text-xs font-semibold uppercase tracking-wider text-ink-secondary"
        >
          {labels.label}
        </span>
        {value.url !== null ? (
          <button
            type="button"
            onClick={() => choose({ url: null, file: null })}
            className="text-xs font-semibold text-accent-bright transition hover:underline"
          >
            {labels.remove}
          </button>
        ) : null}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={PROFILE_IMAGE_ACCEPT}
        onChange={(event) => void handleFile(event)}
        aria-label={labels.upload}
        tabIndex={-1}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-xs font-semibold leading-none text-ink transition hover:border-accent-bright/60 hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-60"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          className="h-4 w-4 shrink-0"
        >
          <path
            d="M8 10.5V3M5 5.5 8 2.5l3 3M2.5 10.5v1.75c0 .7.55 1.25 1.25 1.25h8.5c.7 0 1.25-.55 1.25-1.25V10.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {isPreparing ? t.profileModal.images.preparing : labels.upload}
      </button>
      <p
        role={hasFailed ? 'alert' : undefined}
        className={`text-xs leading-relaxed ${
          hasFailed ? 'text-accent-bright' : 'text-ink-muted'
        }`}
      >
        {hasFailed ? t.profileModal.images.invalidFile : labels.hint}
      </p>

      {children}

      <div
        className={`grid gap-2 ${
          kind === 'avatar' ? 'grid-cols-4 sm:grid-cols-8' : 'grid-cols-4'
        }`}
      >
        {PROFILE_IMAGE_PRESETS[kind].map((preset, index) => {
          const isSelected = value.url === preset;
          return (
            <button
              key={preset}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${labels.presetAria} ${index + 1}`}
              onClick={() => choose({ url: preset, file: null })}
              className={`overflow-hidden rounded-xl border-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
                kind === 'avatar' ? 'aspect-square' : 'aspect-[2/1]'
              } ${
                isSelected
                  ? 'border-ink'
                  : 'border-transparent hover:border-line-strong'
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preset}
                alt=""
                className="h-full w-full rounded-[9px] object-cover"
              />
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
