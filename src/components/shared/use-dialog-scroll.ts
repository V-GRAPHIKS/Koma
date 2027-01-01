'use client';

import { useEffect } from 'react';

const WHEEL_LINE_PX = 40;
const WHEEL_GESTURE_GAP_MS = 200;

// Shared by all dialogs: one can open while another is still animating out.
let openDialogs = 0;
let previousOverflow = '';
let wheelScroller: HTMLElement | null = null;
let wheelTargetTop = 0;
let lastWheelAt = -Infinity;

function handleWheel(event: WheelEvent): void {
  const scroller = Array.from(
    document.querySelectorAll<HTMLElement>('[data-dialog-scroll]'),
  ).findLast((element) => element.offsetParent !== null);

  // Over the content itself the browser already scrolls; ctrl is zoom.
  if (
    !scroller ||
    event.ctrlKey ||
    scroller.contains(event.target as Node)
  ) {
    return;
  }

  const unit =
    event.deltaMode === WheelEvent.DOM_DELTA_LINE
      ? WHEEL_LINE_PX
      : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
        ? scroller.clientHeight
        : 1;
  const delta = event.deltaY * unit;

  // Quick notches add up instead of restarting from mid-animation.
  if (
    scroller !== wheelScroller ||
    event.timeStamp - lastWheelAt > WHEEL_GESTURE_GAP_MS
  ) {
    wheelScroller = scroller;
    wheelTargetTop = scroller.scrollTop;
  }
  lastWheelAt = event.timeStamp;
  wheelTargetTop = Math.min(
    Math.max(wheelTargetTop + delta, 0),
    scroller.scrollHeight - scroller.clientHeight,
  );

  const isNotch = Math.abs(delta) >= WHEEL_LINE_PX;
  const reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  scroller.scrollTo({
    top: wheelTargetTop,
    behavior: isNotch && !reducedMotion ? 'smooth' : 'auto',
  });
}

/**
 * While a dialog is open: locks page scroll and sends the wheel to the topmost
 * visible `data-dialog-scroll` element, wherever the cursor is.
 */
export function useDialogScroll(isOpen: boolean): void {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    if (openDialogs === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      window.addEventListener('wheel', handleWheel, { passive: true });
    }
    openDialogs += 1;

    return () => {
      openDialogs -= 1;
      if (openDialogs === 0) {
        document.body.style.overflow = previousOverflow;
        window.removeEventListener('wheel', handleWheel);
        wheelScroller = null;
      }
    };
  }, [isOpen]);
}
