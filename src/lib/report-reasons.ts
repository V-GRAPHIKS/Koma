/** Shared by the database, the API and the report form. */
export const REPORT_REASONS = [
  'harassment',
  'inappropriate',
  'spam',
  'impersonation',
  'other',
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];
