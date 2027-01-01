import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startPoller } from '../poller';

describe('startPoller', () => {
  const check = vi.fn();
  let visible = true;
  const start = () =>
    startPoller({ check, minDelayMs: 4_000, isVisible: () => visible });
  const checksDuring = (ms: number) => {
    check.mockClear();
    vi.advanceTimersByTime(ms);
    return check.mock.calls.length;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    check.mockReset();
    visible = true;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('slows down after 1 and after 5 quiet minutes', () => {
    const poller = start();
    expect(check).toHaveBeenCalledTimes(1);
    expect(checksDuring(60_000)).toBe(15);
    expect(checksDuring(60_000)).toBe(4);
    vi.advanceTimersByTime(5 * 60_000);
    expect(checksDuring(10 * 60_000)).toBe(10);
    poller.stop();
    expect(checksDuring(10 * 60_000)).toBe(0);
  });

  it('checks at once and speeds up again when something happens', () => {
    const poller = start();
    vi.advanceTimersByTime(10 * 60_000);
    check.mockClear();
    poller.markActive();
    expect(check).toHaveBeenCalledTimes(1);
    expect(checksDuring(20_000)).toBe(5);
    poller.stop();
  });

  it('does not postpone or add checks while someone keeps typing', () => {
    const poller = start();
    check.mockClear();
    for (let i = 0; i < 80; i += 1) {
      vi.advanceTimersByTime(100);
      poller.markActive();
    }
    expect(check).toHaveBeenCalledTimes(2);
    poller.stop();
  });

  it('stops while hidden and checks when shown again', () => {
    const poller = start();
    visible = false;
    poller.visibilityChanged();
    expect(checksDuring(60 * 60_000)).toBe(0);
    visible = true;
    poller.visibilityChanged();
    expect(check).toHaveBeenCalledTimes(1);
    poller.stop();
  });
});
