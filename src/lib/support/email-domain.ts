import { Resolver } from 'node:dns/promises';

const LOOKUP = { timeout: 2_000, tries: 2 };

/**
 * False when the domain of the address cannot receive email: it does not exist
 * or has no mail server. Whether the mailbox itself exists cannot be known
 * without writing to it. A DNS failure is not the sender's fault, so it passes.
 */
export async function canReceiveEmail(email: string): Promise<boolean> {
  const domain = email.slice(email.lastIndexOf('@') + 1);
  try {
    const records = await new Resolver(LOOKUP).resolveMx(domain);
    // A single empty exchange means "no email here" (RFC 7505).
    return records.some(({ exchange }) => exchange !== '' && exchange !== '.');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code !== 'ENOTFOUND' && code !== 'ENODATA';
  }
}
