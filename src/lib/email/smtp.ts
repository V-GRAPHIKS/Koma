import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline';
import { connect } from 'node:tls';

const SMTP_TIMEOUT_MS = 10_000;
const DEFAULT_HOST = 'smtp.gmail.com';
const DEFAULT_PORT = 465;
const FROM_NAME = 'Koma';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  password: string;
}

function readSmtpConfig(): SmtpConfig | null {
  const user = process.env.SMTP_USER?.trim();
  // Google shows app passwords in groups of four letters.
  const password = process.env.SMTP_PASSWORD?.replace(/\s+/g, '');
  if (!user || !password) {
    return null;
  }

  return {
    host: process.env.SMTP_HOST?.trim() || DEFAULT_HOST,
    port: Number(process.env.SMTP_PORT) || DEFAULT_PORT,
    user,
    password,
  };
}

export function isEmailConfigured(): boolean {
  return readSmtpConfig() !== null;
}

/** An address is written into SMTP commands and headers, so no line breaks. */
function assertAddress(address: string): string {
  if (!/^[^\s<>@]+@[^\s<>@]+$/.test(address)) {
    throw new Error('Invalid email address.');
  }
  return address;
}

function encodeBody(value: string): string {
  const encoded = Buffer.from(value, 'utf8').toString('base64');
  return encoded.match(/.{1,76}/g)?.join('\r\n') ?? '';
}

/** RFC 2047: accented text in a header, in chunks that fit the line limit. */
function encodeHeader(value: string): string {
  const chunks: string[] = [''];
  for (const char of value) {
    const last = chunks.length - 1;
    if (Buffer.byteLength(chunks[last] + char, 'utf8') > 42) {
      chunks.push(char);
    } else {
      chunks[last] += char;
    }
  }
  return chunks
    .map((chunk) => `=?UTF-8?B?${Buffer.from(chunk, 'utf8').toString('base64')}?=`)
    .join('\r\n ');
}

export function buildMimeMessage(from: string, message: EmailMessage): string {
  const boundary = `koma-${randomUUID()}`;
  const part = (type: string, body: string) => [
    `--${boundary}`,
    `Content-Type: ${type}; charset=utf-8`,
    'Content-Transfer-Encoding: base64',
    '',
    encodeBody(body),
  ];

  return [
    `From: ${FROM_NAME} <${assertAddress(from)}>`,
    `To: <${assertAddress(message.to)}>`,
    ...(message.replyTo ? [`Reply-To: <${assertAddress(message.replyTo)}>`] : []),
    `Subject: ${encodeHeader(message.subject)}`,
    `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${randomUUID()}@${from.split('@')[1]}>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative;\r\n boundary="${boundary}"`,
    '',
    ...part('text/plain', message.text),
    ...part('text/html', message.html),
    `--${boundary}--`,
  ].join('\r\n');
}

/** Sends one email over SMTP with TLS. Throws when the server refuses it. */
export async function sendSmtpEmail(message: EmailMessage): Promise<void> {
  const config = readSmtpConfig();
  if (!config) {
    throw new Error('SMTP is not configured.');
  }
  const mime = buildMimeMessage(config.user, message);

  const socket = connect({
    host: config.host,
    port: config.port,
    servername: config.host,
  });
  const failure = new Promise<never>((_, reject) => {
    socket.once('error', reject);
    socket.once('close', () => reject(new Error('SMTP connection closed.')));
    socket.setTimeout(SMTP_TIMEOUT_MS, () => {
      socket.destroy(new Error('SMTP connection timed out.'));
    });
  });
  // Handled through the race below; this one covers a close after success.
  failure.catch(() => {});

  const lines = createInterface({ input: socket })[Symbol.asyncIterator]();
  const expect = async (code: string): Promise<void> => {
    for (;;) {
      const { value, done } = await Promise.race([lines.next(), failure]);
      if (done) {
        throw new Error('SMTP connection closed.');
      }
      // "250-" continues on the next line, "250 " is the last one.
      if (value.charAt(3) === '-') {
        continue;
      }
      if (!value.startsWith(code)) {
        throw new Error(`SMTP server answered ${value.slice(0, 3)}.`);
      }
      return;
    }
  };
  const command = async (line: string, code: string): Promise<void> => {
    socket.write(`${line}\r\n`);
    await expect(code);
  };

  try {
    await expect('220');
    await command('EHLO koma', '250');
    const credentials = Buffer.from(
      `\u0000${config.user}\u0000${config.password}`,
      'utf8',
    ).toString('base64');
    await command(`AUTH PLAIN ${credentials}`, '235');
    await command(`MAIL FROM:<${config.user}>`, '250');
    await command(`RCPT TO:<${message.to}>`, '250');
    await command('DATA', '354');
    await command(`${mime}\r\n.`, '250');
    socket.write('QUIT\r\n');
  } finally {
    socket.end();
  }
}
