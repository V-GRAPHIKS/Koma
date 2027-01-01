import { resolveSiteOrigin } from '@/lib/site-url';
import { checkRateLimit, RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';
import { isEmailConfigured, sendSmtpEmail, type EmailMessage } from './smtp';

export { isEmailConfigured };

interface AccountEmailParams {
  to: string;
  name: string;
  url: string;
}

interface EmailCopy {
  subject: string;
  title: string;
  bodyPt: string;
  bodyEn: string;
  button: string;
  notePt: string;
  noteEn: string;
}

const RESET_COPY: EmailCopy = {
  subject: 'Koma: recuperar palavra-passe / reset your password',
  title: 'Escolhe uma nova palavra-passe',
  bodyPt: 'Recebemos um pedido para mudar a palavra-passe da tua conta Koma.',
  bodyEn: 'We received a request to change the password of your Koma account.',
  button: 'Mudar palavra-passe / Reset password',
  notePt:
    'O link é válido durante 1 hora. Se não fizeste este pedido, ignora este email: a tua palavra-passe não muda.',
  noteEn:
    'The link expires in 1 hour. If you did not ask for this, ignore this email: your password stays the same.',
};

const VERIFY_COPY: EmailCopy = {
  subject: 'Koma: confirma o teu email / confirm your email',
  title: 'Confirma o teu email',
  bodyPt: 'Falta só um passo: confirma que este email é teu para entrares no Koma.',
  bodyEn: 'One last step: confirm this is your email address to start using Koma.',
  button: 'Confirmar email / Confirm email',
  notePt:
    'O link é válido durante 24 horas. Se não criaste uma conta no Koma, ignora este email.',
  noteEn:
    'The link expires in 24 hours. If you did not create a Koma account, ignore this email.',
};

const EXISTING_ACCOUNT_COPY: EmailCopy = {
  subject: 'Koma: já tens uma conta / you already have an account',
  title: 'Já tens uma conta no Koma',
  bodyPt:
    'Alguém tentou criar uma conta com este email, mas ele já está registado. Se foste tu, basta iniciar sessão.',
  bodyEn:
    'Someone tried to create an account with this email, but it is already registered. If it was you, just sign in.',
  button: 'Iniciar sessão / Sign in',
  notePt: 'Se não foste tu, ignora este email. A tua conta não mudou.',
  noteEn: 'If it was not you, ignore this email. Your account has not changed.',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildAccountEmail(
  params: AccountEmailParams,
  copy: EmailCopy,
): EmailMessage {
  const url = new URL(params.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Invalid email link protocol.');
  }

  const name = params.name.trim();
  const greeting = name ? `Olá, ${name}!` : 'Olá!';
  const safeUrl = escapeHtml(url.toString());

  const text = [
    greeting,
    '',
    copy.bodyPt,
    copy.bodyEn,
    '',
    `${copy.button}: ${url.toString()}`,
    '',
    copy.notePt,
    copy.noteEn,
    '',
    'Koma',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="pt">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(copy.subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#080705;color:#FFFFFA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#080705;padding:40px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#15161B;border:1px solid #2B2E3A;border-radius:16px;padding:32px;">
            <tr>
              <td style="font-size:20px;font-weight:800;color:#FFFFFA;padding-bottom:28px;">KO<span style="color:#DF5B72;">MA</span></td>
            </tr>
            <tr>
              <td style="font-size:24px;font-weight:800;line-height:1.25;color:#FFFFFA;padding-bottom:16px;">${escapeHtml(copy.title)}</td>
            </tr>
            <tr>
              <td style="font-size:16px;line-height:1.6;color:#C6C8D4;padding-bottom:12px;">${escapeHtml(greeting)} ${escapeHtml(copy.bodyPt)}</td>
            </tr>
            <tr>
              <td style="font-size:14px;line-height:1.6;color:#9498AA;padding-bottom:28px;">${escapeHtml(copy.bodyEn)}</td>
            </tr>
            <tr>
              <td style="padding-bottom:28px;">
                <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#912F40;color:#FFFFFA;font-size:16px;font-weight:700;text-decoration:none;padding:14px 24px;border-radius:12px;">${escapeHtml(copy.button)}</a>
              </td>
            </tr>
            <tr>
              <td style="font-size:13px;line-height:1.6;color:#9498AA;border-top:1px solid #2B2E3A;padding-top:20px;">${escapeHtml(copy.notePt)}<br /><br />${escapeHtml(copy.noteEn)}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { to: params.to, subject: copy.subject, html, text };
}

/** Never throws: a failed email must not undo what the user just did. */
async function dispatch(message: EmailMessage): Promise<void> {
  try {
    await sendSmtpEmail(message);
  } catch (error) {
    // Without the recipient, which is private.
    console.error(
      '[Koma Email] Failed to send email:',
      error instanceof Error ? error.message : 'Unknown error',
    );
  }
}

async function sendAccountEmail(
  params: AccountEmailParams,
  copy: EmailCopy,
): Promise<void> {
  let message: EmailMessage;
  try {
    message = buildAccountEmail(params, copy);
  } catch {
    console.error('[Koma Email] Refused to send an email with an invalid link.');
    return;
  }

  if (!isEmailConfigured()) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[Koma Dev Email] ${copy.subject}: ${params.url}`);
    } else {
      console.warn('[Koma Email] SMTP is not configured; email was skipped.');
    }
    return;
  }

  // Nobody can use Koma to flood someone else's inbox.
  const limit = checkRateLimit(
    `email:${params.to.toLowerCase()}`,
    RATE_LIMIT_PRESETS.emails,
  );
  if (!limit.allowed) {
    console.warn('[Koma Email] Too many emails to the same address; skipped.');
    return;
  }

  await dispatch(message);
}

export async function sendPasswordResetEmail(
  params: AccountEmailParams,
): Promise<void> {
  await sendAccountEmail(params, RESET_COPY);
}

export async function sendVerificationEmail(
  params: AccountEmailParams,
): Promise<void> {
  await sendAccountEmail(params, VERIFY_COPY);
}

export async function sendExistingAccountEmail(
  params: Omit<AccountEmailParams, 'url'>,
): Promise<void> {
  await sendAccountEmail(
    { ...params, url: `${resolveSiteOrigin()}/login` },
    EXISTING_ACCOUNT_COPY,
  );
}

/** Tells whoever runs Koma about a report or a support message. */
export async function sendSupportNotification(params: {
  subject: string;
  text: string;
  replyTo?: string;
}): Promise<void> {
  const to = process.env.SUPPORT_EMAIL?.trim() || process.env.SMTP_USER?.trim();
  if (!to || !isEmailConfigured()) {
    return;
  }

  await dispatch({
    to,
    subject: params.subject,
    text: params.text,
    html: `<pre style="font-family:sans-serif;font-size:15px;white-space:pre-wrap;">${escapeHtml(params.text)}</pre>`,
    replyTo: params.replyTo,
  });
}
