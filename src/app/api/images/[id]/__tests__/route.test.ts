import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/users/profile-images.service', () => ({
  findProfileImage: vi.fn(),
}));

import { findProfileImage } from '@/lib/users/profile-images.service';
import { GET } from '../route';

const findMock = vi.mocked(findProfileImage);
const ID = '11111111-1111-4111-8111-111111111111';

function get(id: string) {
  return GET(new NextRequest(`http://localhost:3000/api/images/${id}`), {
    params: Promise.resolve({ id }),
  });
}

describe('GET /api/images/[id]', () => {
  beforeEach(() => {
    findMock.mockReset();
  });

  it('serves the stored bytes as a cacheable JPEG', async () => {
    findMock.mockResolvedValue(Buffer.from([0xff, 0xd8, 0xff]));
    const response = await get(ID);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/jpeg');
    expect(response.headers.get('Cache-Control')).toContain('max-age=86400');
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      new Uint8Array([0xff, 0xd8, 0xff]),
    );
  });

  it('returns 404 for bad or unknown ids', async () => {
    expect((await get('abc')).status).toBe(404);
    expect(findMock).not.toHaveBeenCalled();
    findMock.mockResolvedValue(null);
    expect((await get(ID)).status).toBe(404);
  });
});
