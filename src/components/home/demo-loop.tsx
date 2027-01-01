'use client';

import {
  motion,
  useAnimate,
  useInView,
  useReducedMotion,
} from 'framer-motion';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { CINEMA_EASE } from '@/components/shared/motion-primitives';

/** One moment of a demo that plays by itself. */
export interface DemoStep<T> {
  value: T;
  ms: number;
  /** The `data-demo` of the element under the cursor; hidden without one. */
  target?: string;
  isPressed?: boolean;
}

/**
 * Plays the steps in a loop while the demo is on screen. With reduced motion
 * it stays on the last step, which shows the result.
 */
export function useDemoLoop<T>(steps: readonly DemoStep<T>[]): {
  ref: RefObject<HTMLDivElement | null>;
  step: DemoStep<T>;
} {
  const ref = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(ref, { amount: 0.5 });
  const isStill = Boolean(useReducedMotion());
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!isInView || isStill) {
      return;
    }
    const timer = window.setTimeout(
      () => setIndex((index + 1) % steps.length),
      steps[index].ms,
    );
    return () => window.clearTimeout(timer);
  }, [index, isInView, isStill, steps]);

  return { ref, step: steps[isStill ? steps.length - 1 : index] };
}

/** An arrow that moves over the demo; its parent must be `relative`. */
export function DemoCursor({ step }: { step: DemoStep<unknown> }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const { target, isPressed = false } = step;

  useEffect(() => {
    const cursor = scope.current;
    const demo = cursor?.parentElement;
    if (!cursor || !demo) {
      return;
    }
    const element = target
      ? demo.querySelector<HTMLElement>(`[data-demo="${target}"]`)
      : null;
    if (!element) {
      animate(cursor, { opacity: 0 }, { duration: 0.3 });
      return;
    }
    const box = demo.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    animate(
      cursor,
      {
        x: rect.left - box.left + rect.width * 0.55,
        y: rect.top - box.top + rect.height * 0.55,
        opacity: 1,
      },
      { duration: 0.6, ease: CINEMA_EASE },
    );
  }, [animate, scope, target]);

  return (
    <span
      ref={scope}
      className="pointer-events-none absolute top-0 left-0 z-10 opacity-0"
      // Comes in from the bottom right corner the first time.
      style={{ transform: 'translateX(300px) translateY(150px)' }}
    >
      <motion.svg
        viewBox="0 0 20 20"
        className="h-6 w-6 origin-top-left drop-shadow-[0_2px_4px_rgba(0,0,0,0.7)]"
        initial={false}
        animate={{ scale: isPressed ? 0.78 : 1 }}
        transition={{ duration: 0.12 }}
      >
        <path
          d="M2 1.5v14.2l3.9-3.6 2.5 5.7 2.7-1.2-2.5-5.6h5.3z"
          fill="#fff"
          stroke="#080705"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </motion.svg>
    </span>
  );
}
