import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthSession } from '@/lib/auth';
import { resetRateLimitStore } from '@/lib/security/rate-limit';

vi.mock('@/db', () => ({ db: {} }));
vi.mock('@/lib/auth', () => ({ getSessionFromHeaders: vi.fn() }));
vi.mock('@/lib/users/friends.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/users/friends.service')>()),
  blockUser: vi.fn(),
  unblockUser: vi.fn(),
}));

import { getSessionFromHeaders } from '@/lib/auth';
import {
  blockUser,
  SelfFriendshipError,
  unblockUser,
} from '@/lib/users/friends.service';
import { DELETE, POST } from '../route';

const VIEWER_ID = '11111111-1111-4111-8111-111111111111';
const sessionMock = vi.mocked(getSessionFromHeaders);

function call(handler: typeof POST, method: string, username = 'ana_koma') {
  return handler(
    new NextRequest(`http://localhost:3000/api/blocks/${username}`, { method }),
    { params: Promise.resolve({ username }) },
  );
}

describe('/api/blocks/[username]', () => {
  beforeEach(() => {
    resetRateLimitStore();
    sessionMock.mockResolvedValue({
      user: { id: VIEWER_ID, username: 'koma_user' },
    } as AuthSession);
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it('requires a session', async () => {
    sessionMock.mockResolvedValue(null);

    expect((await call(POST, 'POST')).status).toBe(401);
    expect((await call(DELETE, 'DELETE')).status).toBe(401);
    expect(blockUser).not.toHaveBeenCalled();
    expect(unblockUser).not.toHaveBeenCalled();
  });

  it('blocks and unblocks as the signed-in user', async () => {
    vi.mocked(blockUser).mockResolvedValue('blocked');
    vi.mocked(unblockUser).mockResolvedValue('none');

    expect(await (await call(POST, 'POST')).json()).toEqual({
      status: 'blocked',
    });
    expect(blockUser).toHaveBeenCalledWith(VIEWER_ID, 'ana_koma');
    expect(await (await call(DELETE, 'DELETE')).json()).toEqual({
      status: 'none',
    });
    expect(unblockUser).toHaveBeenCalledWith(VIEWER_ID, 'ana_koma');
  });

  it('refuses to block yourself', async () => {
    vi.mocked(blockUser).mockRejectedValueOnce(new SelfFriendshipError());

    expect((await call(POST, 'POST')).status).toBe(400);
  });
});
