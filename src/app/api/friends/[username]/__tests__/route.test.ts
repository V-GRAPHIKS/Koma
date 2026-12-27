import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthSession } from '@/lib/auth';
import { resetRateLimitStore } from '@/lib/security/rate-limit';

vi.mock('@/db', () => ({ db: {} }));
vi.mock('@/lib/auth', () => ({ getSessionFromHeaders: vi.fn() }));
vi.mock('@/lib/users/friends.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/users/friends.service')>()),
  addFriend: vi.fn(),
  removeFriend: vi.fn(),
  listFriends: vi.fn(),
}));

import { getSessionFromHeaders } from '@/lib/auth';
import {
  addFriend,
  listFriends,
  removeFriend,
  SelfFriendshipError,
} from '@/lib/users/friends.service';
import { UserNotFoundError } from '@/lib/users/profile.service';
import { GET } from '../../route';
import { DELETE, POST } from '../route';

const VIEWER_ID = '11111111-1111-4111-8111-111111111111';
const sessionMock = vi.mocked(getSessionFromHeaders);

function call(handler: typeof POST, method: string, username = 'ana_koma') {
  return handler(
    new NextRequest(`http://localhost:3000/api/friends/${username}`, {
      method,
    }),
    { params: Promise.resolve({ username }) },
  );
}

describe('/api/friends', () => {
  beforeEach(() => {
    resetRateLimitStore();
    sessionMock.mockResolvedValue({
      user: { id: VIEWER_ID, username: 'koma_user' },
    } as AuthSession);
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  it('requires a session everywhere', async () => {
    sessionMock.mockResolvedValue(null);

    const list = await GET(new NextRequest('http://localhost:3000/api/friends'));
    expect(list.status).toBe(401);
    expect((await call(POST, 'POST')).status).toBe(401);
    expect((await call(DELETE, 'DELETE')).status).toBe(401);
    expect(addFriend).not.toHaveBeenCalled();
    expect(removeFriend).not.toHaveBeenCalled();
    expect(listFriends).not.toHaveBeenCalled();
  });

  it('acts as the signed-in user and returns the new status', async () => {
    vi.mocked(addFriend).mockResolvedValue('outgoing');
    vi.mocked(removeFriend).mockResolvedValue('none');

    expect(await (await call(POST, 'POST')).json()).toEqual({
      status: 'outgoing',
    });
    expect(addFriend).toHaveBeenCalledWith(VIEWER_ID, 'ana_koma');
    expect(await (await call(DELETE, 'DELETE')).json()).toEqual({
      status: 'none',
    });
    expect(removeFriend).toHaveBeenCalledWith(VIEWER_ID, 'ana_koma');
  });

  it('maps invalid, self and unknown usernames to client errors', async () => {
    expect((await call(POST, 'POST', 'a!')).status).toBe(400);
    expect(addFriend).not.toHaveBeenCalled();

    vi.mocked(addFriend).mockRejectedValueOnce(new SelfFriendshipError());
    expect((await call(POST, 'POST')).status).toBe(400);
    vi.mocked(addFriend).mockRejectedValueOnce(new UserNotFoundError());
    expect((await call(POST, 'POST')).status).toBe(404);
  });

  it('hides unexpected errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(addFriend).mockRejectedValueOnce(new Error('secret'));

    const response = await call(POST, 'POST');
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('secret');
  });
});
