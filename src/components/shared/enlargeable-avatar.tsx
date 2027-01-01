'use client';

import { useCallback, useState } from 'react';
import { ImageLightbox } from '@/components/home/image-lightbox';
import { useI18n } from '@/components/providers/preferences-provider';
import { useDialogScroll } from '@/components/shared/use-dialog-scroll';

/** A profile photo that opens in a large size when clicked. */
export function EnlargeableAvatar({
  src,
  name,
  onError,
  buttonClassName,
  imageClassName,
}: {
  src: string;
  name: string;
  onError: () => void;
  buttonClassName: string;
  imageClassName: string;
}) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);
  useDialogScroll(isOpen);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={`${t.publicProfile.openPhotoAria} ${name}`}
        aria-haspopup="dialog"
        className={`block cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${buttonClassName}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          onError={onError}
          className={imageClassName}
        />
      </button>

      {isOpen ? (
        <ImageLightbox src={src} alt={name} isSquare onClose={close} />
      ) : null}
    </>
  );
}
