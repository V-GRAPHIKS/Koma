import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthSession } from '@/lib/auth';
import { resetRateLimitStore } from '@/lib/security/rate-limit';

vi.mock('@/db', () => ({ db: {} }));
vi.mock('@/lib/auth', () => ({ getSessionFromHeaders: vi.fn() }));
vi.mock('@/lib/support/support.service', () => ({ reportUser: vi.fn() }));

import { getSessionFromHeaders } from '@/lib/auth';
import { reportUser } from '@/lib/support/support.service';
import { SelfFriendshipError } from '@/lib/users/friends.service';
import { UserNotFoundError } from '@/lib/users/profile.service';
import { POST } from '../route';

const VIEWER = {
  id: '11111111-1111-4111-8111-111111111111',
  username: 'koma_user',
};
const sessionMock = vi.mocked(getSessionFromHeaders);

function report(body: unknown, username = 'ana_koma') {
  return POST(
    new NextRequest(`http://localhost:3000/api/reports/${username}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ username }) },
  );
}

describe('POST /api/reports/[username]', () => {
  beforeEach(() => {
    resetRateLimitStore();
    sessionMock.mockResolvedValue({ user: VIEWER } as AuthSession);
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  it('requires a session', async () => {
    sessionMock.mockResolvedValue(null);

    expect((await report({ reason: 'spam' })).status).toBe(401);
    expect(reportUser).not.toHaveBeenCalled();
  });

  it('stores the report as the signed-in user', async () => {
    const response = await report({ reason: 'spam', details: '  Links  ' });

    expect(response.status).toBe(201);
    expect(reportUser).toHaveBeenCalledWith(VIEWER, 'ana_koma', {
      reason: 'spam',
      details: 'Links',
    });
  });

  it('maps invalid, self and unknown targets to client errors', async () => {
    expect((await report({ reason: 'boredom' })).status).toBe(400);
    expect((await report({ reason: 'spam' }, 'a!')).status).toBe(400);
    expect(reportUser).not.toHaveBeenCalled();

    vi.mocked(reportUser).mockRejectedValueOnce(new SelfFriendshipError());
    expect((await report({ reason: 'spam' })).status).toBe(400);
    vi.mocked(reportUser).mockRejectedValueOnce(new UserNotFoundError());
    expect((await report({ reason: 'spam' })).status).toBe(404);
  });

  it('limits reports to five an hour', async () => {
    for (let index = 0; index < 5; index += 1) {
      expect((await report({ reason: 'spam' })).status).toBe(201);
    }

    expect((await report({ reason: 'spam' })).status).toBe(429);
    expect(reportUser).toHaveBeenCalledTimes(5);
  });

  it('keeps private text out of the logs and the response', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(reportUser).mockRejectedValueOnce(new Error('private text'));

    const response = await report({ reason: 'spam' });

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('private text');
    expect(JSON.stringify(log.mock.calls)).not.toContain('private text');
  });
});
