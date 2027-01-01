import { relations, sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  customType,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { PROFILE_IMAGE_KINDS } from '../lib/profile-images';
import { REPORT_REASONS } from '../lib/report-reasons';
import type { MediaSource } from '../types/media';

const bytea = customType<{ data: Buffer }>({
  dataType: () => 'bytea',
});

export const mediaSourceEnum = pgEnum('media_source', [
  'tmdb',
  // No longer used: PostgreSQL cannot take a value out.
  'anilist',
  'openlibrary',
  'steam',
  'igdb',
  'mangaupdates',
]);
export const mediaTypeEnum = pgEnum('media_type', [
  'movie',
  'tv',
  'anime',
  'book',
  'game',
]);
export const profileImageKindEnum = pgEnum(
  'profile_image_kind',
  PROFILE_IMAGE_KINDS
);
export const reportReasonEnum = pgEnum('report_reason', REPORT_REASONS);
export const entryStatusEnum = pgEnum('entry_status', [
  'watching',
  'completed',
  'planned',
  'dropped',
]);

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    username: text('username').notNull(),
    /** Null until the first change after signing up. */
    usernameChangedAt: timestamp('username_changed_at', { withTimezone: true }),
    email: text('email').notNull(),
    emailVerified: boolean('email_verified').notNull().default(false),
    avatarUrl: text('avatar_url'),
    coverUrl: text('cover_url'),
    /** Vertical focus of the cover photo: 0 is the top, 100 the bottom. */
    coverPosition: smallint('cover_position').notNull().default(50),
    bio: text('bio'),
    /** Only friends see the library of a private profile. */
    isPrivate: boolean('is_private').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('users_username_unique_idx').on(table.username),
    uniqueIndex('users_email_unique_idx').on(table.email),
    uniqueIndex('users_username_lower_unique_idx').on(
      sql`lower(${table.username})`
    ),
  ]
);

/** Photos uploaded by users, as JPEG: at most one avatar and one cover each. */
export const profileImages = pgTable(
  'profile_images',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: profileImageKindEnum('kind').notNull(),
    data: bytea('data').notNull(),
  },
  (table) => [
    uniqueIndex('profile_images_user_kind_unique_idx').on(
      table.userId,
      table.kind
    ),
  ]
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (table) => [
    uniqueIndex('sessions_token_unique_idx').on(table.token),
    index('sessions_user_id_idx').on(table.userId),
  ]
);

export const accounts = pgTable(
  'accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', {
      withTimezone: true,
    }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [index('accounts_user_id_idx').on(table.userId)]
);

export const verifications = pgTable(
  'verifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [index('verifications_identifier_idx').on(table.identifier)]
);

export const mediaItems = pgTable(
  'media_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    externalId: text('external_id').notNull(),
    source: mediaSourceEnum('source').$type<MediaSource>().notNull(),
    type: mediaTypeEnum('type').notNull(),
    title: text('title').notNull(),
    posterUrl: text('poster_url'),
    releaseYear: smallint('release_year'),
    /** Pages, for a book. */
    totalEpisodes: integer('total_episodes'),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('media_items_source_external_type_unique_idx').on(
      table.source,
      table.externalId,
      table.type
    ),
    index('media_items_type_idx').on(table.type),
    check(
      'media_items_total_episodes_positive',
      sql`${table.totalEpisodes} IS NULL OR ${table.totalEpisodes} > 0`
    ),
  ]
);

export const userEntries = pgTable(
  'user_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mediaItemId: uuid('media_item_id')
      .notNull()
      .references(() => mediaItems.id, { onDelete: 'cascade' }),
    status: entryStatusEnum('status').notNull().default('planned'),
    progress: integer('progress').notNull().default(0),
    score: smallint('score'),
    review: text('review'),
    /** When it became a favourite, which is also the order on the profile. */
    favoritedAt: timestamp('favorited_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('user_entries_user_media_unique_idx').on(
      table.userId,
      table.mediaItemId
    ),
    index('user_entries_user_status_idx').on(table.userId, table.status),
    index('user_entries_user_updated_at_idx').on(table.userId, table.updatedAt),
    check('user_entries_progress_non_negative', sql`${table.progress} >= 0`),
    check(
      'user_entries_score_range',
      sql`${table.score} IS NULL OR (${table.score} >= 1 AND ${table.score} <= 10)`
    ),
  ]
);

/**
 * One row per pair of people, whoever asked first. A request is pending until
 * `acceptedAt` is set; declining, cancelling or unfriending deletes the row.
 */
export const friendships = pgTable(
  'friendships',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    requesterId: uuid('requester_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    addresseeId: uuid('addressee_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('friendships_pair_unique_idx').on(
      sql`least(${table.requesterId}, ${table.addresseeId})`,
      sql`greatest(${table.requesterId}, ${table.addresseeId})`
    ),
    index('friendships_requester_idx').on(table.requesterId),
    index('friendships_addressee_idx').on(table.addresseeId),
    check(
      'friendships_not_self',
      sql`${table.requesterId} <> ${table.addresseeId}`
    ),
  ]
);

/** Private text messages between friends. `id` grows with time. */
export const messages = pgTable(
  'messages',
  {
    id: bigint('id', { mode: 'number' })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    recipientId: uuid('recipient_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (table) => [
    index('messages_pair_idx').on(
      sql`least(${table.senderId}, ${table.recipientId})`,
      sql`greatest(${table.senderId}, ${table.recipientId})`,
      table.id
    ),
    index('messages_sender_idx').on(table.senderId),
    index('messages_recipient_idx').on(table.recipientId),
    index('messages_unread_idx')
      .on(table.recipientId, table.senderId)
      .where(sql`${table.readAt} is null`),
    check(
      'messages_not_self',
      sql`${table.senderId} <> ${table.recipientId}`
    ),
  ]
);

/** `userId` no longer sees the messages with `otherId` up to this one. */
export const conversationClears = pgTable(
  'conversation_clears',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    otherId: uuid('other_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lastMessageId: bigint('last_message_id', { mode: 'number' }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.otherId] }),
    index('conversation_clears_other_idx').on(table.otherId),
  ]
);

/** `blockerId` does not want any contact with `blockedId`. */
export const blocks = pgTable(
  'blocks',
  {
    blockerId: uuid('blocker_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    blockedId: uuid('blocked_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.blockerId, table.blockedId] }),
    index('blocks_blocked_idx').on(table.blockedId),
    check('blocks_not_self', sql`${table.blockerId} <> ${table.blockedId}`),
  ]
);

/** Kept when the reporter leaves, removed with the reported account. */
export const reports = pgTable(
  'reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reporterId: uuid('reporter_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    reportedId: uuid('reported_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reason: reportReasonEnum('reason').notNull(),
    details: text('details'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('reports_reporter_idx').on(table.reporterId),
    index('reports_reported_idx').on(table.reportedId),
  ]
);

/** Messages from the support page, also from people without an account. */
export const supportMessages = pgTable('support_messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: text('email').notNull(),
  body: text('body').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  entries: many(userEntries),
  sessions: many(sessions),
  accounts: many(accounts),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, {
    fields: [accounts.userId],
    references: [users.id],
  }),
}));

export const mediaItemsRelations = relations(mediaItems, ({ many }) => ({
  entries: many(userEntries),
}));

export const userEntriesRelations = relations(userEntries, ({ one }) => ({
  user: one(users, {
    fields: [userEntries.userId],
    references: [users.id],
  }),
  mediaItem: one(mediaItems, {
    fields: [userEntries.mediaItemId],
    references: [mediaItems.id],
  }),
}));

export type UserRecord = typeof users.$inferSelect;
export type SessionRecord = typeof sessions.$inferSelect;
export type AccountRecord = typeof accounts.$inferSelect;
export type VerificationRecord = typeof verifications.$inferSelect;
export type MediaItemRecord = typeof mediaItems.$inferSelect;
export type UserEntryRecord = typeof userEntries.$inferSelect;
