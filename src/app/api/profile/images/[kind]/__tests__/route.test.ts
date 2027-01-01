import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_PROFILE_IMAGE_BYTES } from '@/lib/profile-images';
import { resetRateLimitStore } from '@/lib/security/rate-limit';

vi.mock('@/lib/auth', () => ({ getSessionFromHeaders: vi.fn() }));
vi.mock('@/lib/users/profile-images.service', () => ({
  saveProfileImage: vi.fn(),
}));

import { getSessionFromHeaders } from '@/lib/auth';
import { saveProfileImage } from '@/lib/users/profile-images.service';
import { PUT } from '../route';

const getSessionMock = vi.mocked(getSessionFromHeaders);
const saveMock = vi.mocked(saveProfileImage);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2]);

function put(kind: string, body: Uint8Array<ArrayBuffer>) {
  return PUT(
    new NextRequest(`http://localhost:3000/api/profile/images/${kind}`, {
      method: 'PUT',
      body,
    }),
    { params: Promise.resolve({ kind }) },
  );
}

describe('PUT /api/profile/images/[kind]', () => {
  beforeEach(() => {
    resetRateLimitStore();
    saveMock.mockReset().mockResolvedValue('/api/images/new');
    getSessionMock.mockReset().mockResolvedValue({
      user: {
        id: 'user-1',
        username: 'koma_user',
        name: 'Koma User',
        email: 'private@koma.app',
        avatarUrl: null,
        bio: null,
        isPrivate: false,
      },
      session: { id: 'session-1', expiresAt: new Date() },
    });
  });

  it('requires a session', async () => {
    getSessionMock.mockResolvedValue(null);
    expect((await put('avatar', JPEG)).status).toBe(401);
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('stores the photo for the signed-in user', async () => {
    const response = await put('cover', JPEG);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: '/api/images/new' });
    expect(saveMock).toHaveBeenCalledWith('user-1', 'cover', Buffer.from(JPEG));
  });

  it('rejects unknown kinds, files that are not JPEG and large files', async () => {
    expect((await put('banner', JPEG)).status).toBe(404);
    const html = new TextEncoder().encode('<script>alert(1)</script>');
    expect((await put('avatar', html)).status).toBe(400);
    const large = new Uint8Array(MAX_PROFILE_IMAGE_BYTES + 1);
    large.set(JPEG);
    expect((await put('avatar', large)).status).toBe(400);
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('limits how many photos can be sent', async () => {
    for (let i = 0; i < 20; i += 1) {
      await put('avatar', JPEG);
    }
    expect((await put('avatar', JPEG)).status).toBe(429);
  });
});
