import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetRateLimitStore } from '@/lib/security/rate-limit';

vi.mock('@/lib/security/turnstile', () => ({ verifyTurnstileToken: vi.fn() }));
vi.mock('@/lib/support/email-domain', () => ({ canReceiveEmail: vi.fn() }));
vi.mock('@/lib/support/support.service', () => ({
  saveSupportMessage: vi.fn(),
}));

import { verifyTurnstileToken } from '@/lib/security/turnstile';
import { canReceiveEmail } from '@/lib/support/email-domain';
import { saveSupportMessage } from '@/lib/support/support.service';
import { POST } from '../route';

const MESSAGE = {
  email: 'ana@example.test',
  message: 'Não consigo entrar na conta.',
};

function send(body: unknown) {
  return POST(
    new NextRequest('http://localhost:3000/api/support', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  );
}

describe('POST /api/support', () => {
  beforeEach(() => {
    resetRateLimitStore();
    vi.mocked(verifyTurnstileToken).mockResolvedValue({ success: true });
    vi.mocked(canReceiveEmail).mockResolvedValue(true);
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  it('accepts a message without a session', async () => {
    expect((await send(MESSAGE)).status).toBe(201);
    expect(saveSupportMessage).toHaveBeenCalledWith(MESSAGE);
  });

  it('rejects invalid input and failed verification', async () => {
    expect((await send({ ...MESSAGE, email: 'ana' })).status).toBe(400);
    expect((await send({ ...MESSAGE, message: 'Olá' })).status).toBe(400);

    vi.mocked(verifyTurnstileToken).mockResolvedValueOnce({ success: false });
    expect((await send(MESSAGE)).status).toBe(400);
    expect(saveSupportMessage).not.toHaveBeenCalled();
  });

  it('points at the email when it cannot receive messages', async () => {
    vi.mocked(canReceiveEmail).mockResolvedValue(false);
    // More than the message limit: a typo must not use it up.
    for (let index = 0; index < 6; index += 1) {
      const response = await send(MESSAGE);
      expect(response.status).toBe(400);
      expect((await response.json()).error.details.email).toHaveLength(1);
    }
    expect(saveSupportMessage).not.toHaveBeenCalled();

    vi.mocked(canReceiveEmail).mockResolvedValue(true);
    expect((await send(MESSAGE)).status).toBe(201);
  });

  it('limits messages to five an hour', async () => {
    for (let index = 0; index < 5; index += 1) {
      expect((await send(MESSAGE)).status).toBe(201);
    }

    expect((await send(MESSAGE)).status).toBe(429);
  });

  it('keeps private text out of the logs and the response', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(saveSupportMessage).mockRejectedValueOnce(
      new Error('private text'),
    );

    const response = await send(MESSAGE);

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('private text');
    expect(JSON.stringify(log.mock.calls)).not.toContain('private text');
  });
});
