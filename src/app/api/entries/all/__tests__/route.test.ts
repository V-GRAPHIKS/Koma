import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetRateLimitStore } from '@/lib/security/rate-limit';

vi.mock('@/db', () => ({ db: {} }));
vi.mock('@/lib/auth', () => ({ getSessionFromHeaders: vi.fn() }));
vi.mock('@/lib/entries/entries.service', () => ({
  deleteSectionEntries: vi.fn(),
}));

import { getSessionFromHeaders } from '@/lib/auth';
import { deleteSectionEntries } from '@/lib/entries/entries.service';
import { DELETE } from '../route';

const getSessionMock = vi.mocked(getSessionFromHeaders);
const deleteMock = vi.mocked(deleteSectionEntries);

const session = {
  user: {
    id: '11111111-1111-4111-8111-111111111111',
    username: 'koma_user',
    name: 'Koma User',
    email: 'user@koma.app',
    avatarUrl: null,
    bio: null,
    isPrivate: false,
  },
  session: { id: 'session-1', expiresAt: new Date('2027-01-01T00:00:00.000Z') },
};

const request = (query = '?section=games') =>
  new NextRequest(`http://localhost:3000/api/entries/all${query}`, {
    method: 'DELETE',
  });

describe('DELETE /api/entries/all', () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  it('refuses without a session and deletes nothing', async () => {
    getSessionMock.mockResolvedValue(null);
    expect((await DELETE(request())).status).toBe(401);
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it.each(['', '?section=', '?section=all'])(
    'deletes nothing without a known section (%s)',
    async (query) => {
      getSessionMock.mockResolvedValue(session);
      expect((await DELETE(request(query))).status).toBe(400);
      expect(deleteMock).not.toHaveBeenCalled();
    },
  );

  it('empties only the section of the signed-in user', async () => {
    getSessionMock.mockResolvedValue(session);
    expect((await DELETE(request())).status).toBe(204);
    expect(deleteMock).toHaveBeenCalledExactlyOnceWith(
      session.user.id,
      'games',
    );
  });

  it('answers 500 when the database fails', async () => {
    getSessionMock.mockResolvedValue(session);
    deleteMock.mockRejectedValue(new Error('down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await DELETE(request())).status).toBe(500);
  });
});
