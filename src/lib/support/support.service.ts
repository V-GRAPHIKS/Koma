import { db } from '@/db';
import { reports, supportMessages } from '@/db/schema';
import { sendSupportNotification } from '@/lib/email/email';
import { resolveSiteOrigin } from '@/lib/site-url';
import { resolveOtherUserId } from '@/lib/users/friends.service';
import type { ReportInput, SupportMessageInput } from '@/lib/validation/support';

/** Stores the report first, so it is kept even when the email fails. */
export async function reportUser(
  reporter: { id: string; username: string },
  username: string,
  { reason, details }: ReportInput,
): Promise<void> {
  const reportedId = await resolveOtherUserId(reporter.id, username);
  await db.insert(reports).values({
    reporterId: reporter.id,
    reportedId,
    reason,
    details: details || null,
  });

  await sendSupportNotification({
    subject: `Koma: denúncia de @${username}`,
    text: [
      `@${reporter.username} denunciou @${username}.`,
      `Motivo: ${reason}`,
      `Perfil: ${resolveSiteOrigin()}/u/${username}`,
      '',
      details || 'Sem mais detalhes.',
    ].join('\n'),
  });
}

export async function saveSupportMessage({
  email,
  message,
}: SupportMessageInput): Promise<void> {
  await db.insert(supportMessages).values({ email, body: message });
  await sendSupportNotification({
    subject: 'Koma: nova mensagem de suporte',
    text: `De: ${email}\n\n${message}`,
    replyTo: email,
  });
}
