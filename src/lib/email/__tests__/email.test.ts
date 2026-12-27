import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetRateLimitStore } from '@/lib/security/rate-limit';

const sendSmtpEmail = vi.hoisted(() => vi.fn());
vi.mock('../smtp', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../smtp')>()),
  sendSmtpEmail,
}));

import {
  sendPasswordResetEmail,
  sendSupportNotification,
  sendVerificationEmail,
} from '../email';
import { buildMimeMessage, type EmailMessage } from '../smtp';

function decodePart(mime: string, type: string): string {
  const body = mime.split(`Content-Type: ${type}`)[1]?.split('\r\n\r\n')[1];
  return Buffer.from(body?.split('\r\n--')[0] ?? '', 'base64').toString('utf8');
}

describe('account emails', () => {
  beforeEach(() => {
    vi.stubEnv('SMTP_USER', 'koma@example.com');
    vi.stubEnv('SMTP_PASSWORD', 'abcd efgh');
    vi.stubEnv('SUPPORT_EMAIL', '');
    resetRateLimitStore();
    sendSmtpEmail.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  const params = {
    to: 'curator@example.com',
    name: 'David <Curator>',
    url: 'https://koma.example/reset?token=abc123',
  };

  it('sends the reset link as escaped HTML and as plain text', async () => {
    await sendPasswordResetEmail(params);

    const message = sendSmtpEmail.mock.calls[0]?.[0] as EmailMessage;
    expect(message.to).toBe('curator@example.com');
    expect(message.html).toContain('David &lt;Curator&gt;');
    expect(message.html).toContain(params.url);
    expect(message.text).toContain(params.url);
    expect(message.text).toContain('1 hora');
  });

  it('stops after a few emails to the same address', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (let i = 0; i < 10; i += 1) {
      await sendVerificationEmail(params);
    }
    expect(sendSmtpEmail).toHaveBeenCalledTimes(5);
  });

  it('refuses links that are not http', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await sendVerificationEmail({ ...params, url: 'javascript:alert(1)' });
    expect(sendSmtpEmail).not.toHaveBeenCalled();
  });

  it('does not throw when the server fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    sendSmtpEmail.mockRejectedValue(new Error('SMTP server answered 535.'));
    await expect(sendVerificationEmail(params)).resolves.toBeUndefined();
  });

  it('only logs the link when SMTP is not configured', async () => {
    vi.stubEnv('SMTP_PASSWORD', '');
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    await sendVerificationEmail(params);
    expect(sendSmtpEmail).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledTimes(1);
  });

  it('sends support notifications to the sender account by default', async () => {
    await sendSupportNotification({ subject: 'Olá', text: '<b>x</b>' });
    const message = sendSmtpEmail.mock.calls[0]?.[0] as EmailMessage;
    expect(message.to).toBe('koma@example.com');
    expect(message.html).toContain('&lt;b&gt;');
  });
});

describe('buildMimeMessage', () => {
  const message: EmailMessage = {
    to: 'ana@example.com',
    subject: 'Confirmação: já podes começar a usar a tua biblioteca de séries',
    text: 'Olá, Ana! Está tudo pronto.',
    html: '<p>Olá, Ana!</p>',
  };

  it('keeps accents and short lines', () => {
    const mime = buildMimeMessage('koma@example.com', message);
    expect(decodePart(mime, 'text/plain')).toBe(message.text);
    expect(decodePart(mime, 'text/html')).toBe(message.html);
    expect(mime.split('\r\n').every((line) => line.length <= 78)).toBe(true);
  });

  it('refuses addresses that would inject headers', () => {
    expect(() =>
      buildMimeMessage('koma@example.com', {
        ...message,
        to: 'ana@example.com>\r\nBcc: <x@example.com',
      }),
    ).toThrow();
  });
});
