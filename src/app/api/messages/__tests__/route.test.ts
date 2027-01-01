import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthSession } from '@/lib/auth';
import { resetRateLimitStore } from '@/lib/security/rate-limit';

vi.mock('@/db', () => ({ db: {} }));
vi.mock('@/lib/auth', () => ({ getSessionFromHeaders: vi.fn() }));
vi.mock('@/lib/users/friends.service', () => ({
  countFriendRequests: vi.fn(),
  resolveOtherUserId: vi.fn(),
}));
vi.mock('@/lib/users/messages.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/users/messages.service')>()),
  clearThread: vi.fn(),
  countUnreadMessages: vi.fn(),
  getMessageThread: vi.fn(),
  listConversations: vi.fn(),
  markThreadRead: vi.fn(),
  sendMessage: vi.fn(),
}));

import { getSessionFromHeaders } from '@/lib/auth';
import { countFriendRequests } from '@/lib/users/friends.service';
import * as service from '@/lib/users/messages.service';
import { UserNotFoundError } from '@/lib/users/profile.service';
import { GET as getNotifications } from '../../notifications/route';
import { DELETE, GET, PATCH, POST } from '../[username]/route';
import { GET as getList } from '../route';

const sessionMock = vi.mocked(getSessionFromHeaders);
const sendMock = vi.mocked(service.sendMessage);

function call(
  handler: typeof POST,
  method: string,
  { body, query = '', username = 'ana_koma' }: {
    body?: unknown;
    query?: string;
    username?: string;
  } = {},
) {
  return handler(
    new NextRequest(`http://localhost:3000/api/messages/${username}${query}`, {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve({ username }) },
  );
}

describe('/api/messages', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    resetRateLimitStore();
    sessionMock.mockResolvedValue({
      user: { id: 'viewer', username: 'koma_user' },
    } as AuthSession);
  });

  it('requires a session everywhere', async () => {
    sessionMock.mockResolvedValue(null);
    const request = new NextRequest('http://localhost:3000/api/messages');

    expect((await getList(request)).status).toBe(401);
    expect((await getNotifications(request)).status).toBe(401);
    expect((await call(GET, 'GET')).status).toBe(401);
    expect((await call(PATCH, 'PATCH')).status).toBe(401);
    expect(
      (await call(DELETE, 'DELETE', { query: '?through=5' })).status,
    ).toBe(401);
    expect((await call(POST, 'POST', { body: { body: 'olá' } })).status).toBe(
      401,
    );
    expect(sendMock).not.toHaveBeenCalled();
    expect(service.getMessageThread).not.toHaveBeenCalled();
    expect(service.clearThread).not.toHaveBeenCalled();
  });

  it('counts unread messages and friend requests separately', async () => {
    vi.mocked(service.countUnreadMessages).mockResolvedValue(3);
    vi.mocked(countFriendRequests).mockResolvedValue(2);

    const response = await getNotifications(
      new NextRequest('http://localhost:3000/api/notifications'),
    );

    expect(await response.json()).toEqual({
      unreadMessages: 3,
      friendRequests: 2,
    });
    expect(countFriendRequests).toHaveBeenCalledWith('viewer');
  });

  it('sends trimmed text as the signed-in user', async () => {
    const message = { id: 1, isMine: true, body: 'olá', createdAt: 'x' };
    sendMock.mockResolvedValue(message);

    const response = await call(POST, 'POST', { body: { body: '  olá\n' } });
    expect(response.status).toBe(201);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual(message);
    expect(sendMock).toHaveBeenCalledWith('viewer', 'ana_koma', 'olá');
  });

  it('rejects empty, oversized and malformed messages', async () => {
    for (const body of [{ body: '  \u0000 ' }, { body: 'a'.repeat(1001) }, {}]) {
      expect((await call(POST, 'POST', { body })).status).toBe(400);
    }
    expect((await call(POST, 'POST')).status).toBe(400);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('answers 403 to non-friends and 404 to unknown people', async () => {
    sendMock.mockRejectedValueOnce(new service.NotFriendsError());
    expect((await call(POST, 'POST', { body: { body: 'oi' } })).status).toBe(
      403,
    );
    sendMock.mockRejectedValueOnce(new UserNotFoundError());
    expect((await call(POST, 'POST', { body: { body: 'oi' } })).status).toBe(
      404,
    );
  });

  it('passes the cursor on and rejects a bad one', async () => {
    vi.mocked(service.getMessageThread).mockResolvedValue({
      user: { name: 'Ana', username: 'ana_koma', avatarUrl: null },
      canSend: true,
      messages: [],
      hasMore: false,
    });
    expect((await call(GET, 'GET', { query: '?before=12' })).status).toBe(200);
    expect(service.getMessageThread).toHaveBeenCalledWith(
      'viewer',
      'ana_koma',
      12,
    );
    expect((await call(GET, 'GET', { query: '?before=abc' })).status).toBe(400);
  });

  it('clears up to the given message and needs one', async () => {
    expect(
      (await call(DELETE, 'DELETE', { query: '?through=12' })).status,
    ).toBe(200);
    expect(service.clearThread).toHaveBeenCalledExactlyOnceWith(
      'viewer',
      'ana_koma',
      12,
    );
    for (const query of ['', '?through=', '?through=0', '?through=abc']) {
      expect((await call(DELETE, 'DELETE', { query })).status).toBe(400);
    }
    expect(service.clearThread).toHaveBeenCalledOnce();
  });

  it('limits how fast messages are sent', async () => {
    for (let i = 0; i < 40; i += 1) {
      await call(POST, 'POST', { body: { body: 'oi' } });
    }
    expect((await call(POST, 'POST', { body: { body: 'oi' } })).status).toBe(
      429,
    );
  });
});
