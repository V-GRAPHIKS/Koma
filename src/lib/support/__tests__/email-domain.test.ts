import { beforeEach, describe, expect, it, vi } from 'vitest';

const { resolveMx } = vi.hoisted(() => ({ resolveMx: vi.fn() }));
vi.mock('node:dns/promises', () => ({
  Resolver: class {
    resolveMx = resolveMx;
  },
}));

import { canReceiveEmail } from '../email-domain';

const failWith = (code: string) =>
  resolveMx.mockRejectedValueOnce(Object.assign(new Error(code), { code }));

describe('canReceiveEmail', () => {
  beforeEach(() => resolveMx.mockReset());

  it('accepts a domain with a mail server', async () => {
    resolveMx.mockResolvedValueOnce([{ exchange: 'mx.koma.test', priority: 1 }]);
    expect(await canReceiveEmail('ana@koma.test')).toBe(true);
    expect(resolveMx).toHaveBeenCalledWith('koma.test');
  });

  it('rejects domains that do not exist or do not take email', async () => {
    failWith('ENOTFOUND');
    expect(await canReceiveEmail('ana@gmail.con')).toBe(false);
    failWith('ENODATA');
    expect(await canReceiveEmail('ana@koma.test')).toBe(false);
    resolveMx.mockResolvedValueOnce([{ exchange: '', priority: 0 }]);
    expect(await canReceiveEmail('ana@koma.test')).toBe(false);
  });

  it('does not blame the sender when DNS fails', async () => {
    for (const code of ['ETIMEOUT', 'ESERVFAIL', 'ECONNREFUSED']) {
      failWith(code);
      expect(await canReceiveEmail('ana@koma.test')).toBe(true);
    }
  });
});
