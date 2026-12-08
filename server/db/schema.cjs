const { relations, sql } = require('drizzle-orm')
const { bigserial, boolean, index, integer, jsonb, pgTable, serial, text, timestamp, unique } = require('drizzle-orm/pg-core')

const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified')
    .default(false)
    .notNull(),
  image: text('image'),
  createdAt: timestamp('created_at', { mode: 'date' })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { mode: 'date' })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
  role: text('role'),
  banned: boolean('banned').default(false),
  banReason: text('ban_reason'),
  banExpires: timestamp('ban_expires', { mode: 'date' }),
}).enableRLS()

const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { mode: 'date' }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at', { mode: 'date' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { mode: 'date' })
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    impersonatedBy: text('impersonated_by'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [index('session_userId_idx').on(table.userId)],
).enableRLS()

const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', {
      mode: 'date',
    }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', {
      mode: 'date',
    }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { mode: 'date' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { mode: 'date' })
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index('account_userId_idx').on(table.userId)],
).enableRLS()

const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { mode: 'date' }).notNull(),
    createdAt: timestamp('created_at', { mode: 'date' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { mode: 'date' })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)],
).enableRLS()

const tokensTable = pgTable('tokens', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  image: text('image').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  tags: jsonb('tags'),
  attributes: jsonb('attributes'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
    .defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date()),
}, (table) => [index('tokens_user_id_idx').on(table.userId)]).enableRLS()

const documentsTable = pgTable('documents', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  image: text('image').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  fullImage: text('full_image').notNull(),
  fullWidth: integer('full_width').notNull(),
  fullHeight: integer('full_height').notNull(),
  tags: jsonb('tags'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
    .defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date()),
}, (table) => [index('documents_user_id_idx').on(table.userId)]).enableRLS()

const statusesTable = pgTable('statuses', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  color: text('color').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
    .defaultNow(),
}, (table) => [index('statuses_user_id_idx').on(table.userId)]).enableRLS()

const scenariosTable = pgTable('scenarios', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  image: text('image').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  tags: jsonb('tags'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
    .defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date()),
}, (table) => [index('scenarios_user_id_idx').on(table.userId)]).enableRLS()

const scenesTable = pgTable('scenes', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  scenarioId: integer('scenario_id')
    .notNull()
    .references(() => scenariosTable.id, { onDelete: 'cascade' }),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  tags: jsonb('tags'),
  tokens: jsonb('tokens'),
  drawings: jsonb('drawings'),
  startingPosition: jsonb('starting_position'),
  createdAt: timestamp('created_at', { mode: 'date' })
    .defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date' })
    .defaultNow()
    .$onUpdate(() => new Date()),
}, (table) => [
  index('scenes_user_id_idx').on(table.userId),
  index('scenes_scenario_id_idx').on(table.scenarioId),
]).enableRLS()

const roomsTable = pgTable('rooms', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  password: text('password'),
  tags: jsonb('tags'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  sceneId: integer('scene_id').references(() => scenesTable.id, {
    onDelete: 'set null',
  }),
  snapshot: jsonb('snapshot'),
  initiative: jsonb('initiative').default([]),
  isOpen: boolean('is_open').notNull().default(true),
  settings: jsonb('settings').notNull().default({}),
  createdAt: timestamp('created_at', { mode: 'date' })
    .defaultNow(),
  updatedAt: timestamp('updated_at', { mode: 'date' })
    .defaultNow()
    .$onUpdate(() => new Date()),
}, (table) => [
  index('rooms_user_id_idx').on(table.userId),
  index('rooms_scene_id_idx').on(table.sceneId),
]).enableRLS()

const roomPlayersTable = pgTable(
  'room_players',
  {
    id: serial('id').primaryKey(),
    roomId: integer('room_id')
      .notNull()
      .references(() => roomsTable.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role').notNull(),
    joinedAt: timestamp('joined_at', { mode: 'date' })
      .defaultNow(),
  },
  (table) => [
    unique().on(table.roomId, table.userId),
    index('room_players_user_id_idx').on(table.userId),
  ],
).enableRLS()

// Preferências do usuário (Configurações). Ver lib/preferences.ts.
const userPreferencesTable = pgTable('user_preferences', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  data: jsonb('data').notNull().default({}),
  updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
}).enableRLS()

/** Registro de toda ação de administrador que altera algo (quem, o quê, em quem, quando). */
const adminAuditLogTable = pgTable('admin_audit_log', {
    id: serial('id').primaryKey(),
    adminId: text('admin_id')
        .references(() => user.id, { onDelete: 'set null' }),
    /** Cópia do nome do admin: o registro continua legível se a conta dele for excluída. */
    adminName: text('admin_name').notNull(),
    action: text('action').notNull(),
    targetType: text('target_type'),
    targetId: text('target_id'),
    /** Descrição legível do alvo no momento da ação (ex.: e-mail do usuário, nome do token). */
    targetLabel: text('target_label'),
    details: jsonb('details'),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
        .defaultNow()
        .notNull(),
}, (table) => [
    index('admin_audit_log_created_at_idx').on(table.createdAt),
    index('admin_audit_log_admin_id_idx').on(table.adminId),
]).enableRLS()

/** Denúncia feita por usuário ou visitante de sala (sala ou imagem da mesa). */
const reportsTable = pgTable('reports', {
    id: serial('id').primaryKey(),
    targetType: text('target_type').notNull(),
    roomCode: text('room_code'),
    imageUrl: text('image_url'),
    /** Usuário denunciado (dono da sala), resolvido no servidor. */
    targetUserId: text('target_user_id')
        .references(() => user.id, { onDelete: 'set null' }),
    reason: text('reason').notNull(),
    message: text('message'),
    reporterUserId: text('reporter_user_id')
        .references(() => user.id, { onDelete: 'set null' }),
    reporterName: text('reporter_name'),
    status: text('status').notNull().default('open'),
    resolvedBy: text('resolved_by')
        .references(() => user.id, { onDelete: 'set null' }),
    resolvedAt: timestamp('resolved_at', { mode: 'date', withTimezone: true }),
    resolutionNote: text('resolution_note'),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
        .defaultNow()
        .notNull(),
}, (table) => [
    index('reports_status_idx').on(table.status, table.createdAt),
]).enableRLS()

/** Aviso do sistema mostrado a todos ao entrar (manutenção, novidades). */
const announcementsTable = pgTable('announcements', {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    severity: text('severity').notNull().default('info'),
    startsAt: timestamp('starts_at', { mode: 'date', withTimezone: true })
        .defaultNow()
        .notNull(),
    endsAt: timestamp('ends_at', { mode: 'date', withTimezone: true }),
    createdBy: text('created_by')
        .references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
        .defaultNow()
        .notNull(),
}).enableRLS()

/** Evento de uso do produto (medição do funil). Retenção de 180 dias (job diário, FT7). */
const analyticsEventsTable = pgTable('analytics_events', {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    ts: timestamp('ts', { mode: 'date', withTimezone: true })
        .defaultNow()
        .notNull(),
    type: text('type').notNull(),
    userId: text('user_id')
        .references(() => user.id, { onDelete: 'set null' }),
    anonId: text('anon_id'),
    roomId: integer('room_id')
        .references(() => roomsTable.id, { onDelete: 'set null' }),
    props: jsonb('props').notNull().default({}),
}, (table) => [
    index('analytics_events_type_ts_idx').on(table.type, table.ts),
    index('analytics_events_user_ts_idx').on(table.userId, table.ts),
    index('analytics_events_room_ts_idx').on(table.roomId, table.ts),
]).enableRLS()

/** Primeiro toque (origem) de cada conta, gravado na criação do usuário. */
const userAcquisitionTable = pgTable('user_acquisition', {
    userId: text('user_id')
        .primaryKey()
        .references(() => user.id, { onDelete: 'cascade' }),
    utmSource: text('utm_source'),
    utmMedium: text('utm_medium'),
    utmCampaign: text('utm_campaign'),
    ref: text('ref'),
    referrerHost: text('referrer_host'),
    landingPath: text('landing_path'),
    firstSeenAt: timestamp('first_seen_at', { mode: 'date', withTimezone: true }),
    method: text('method'),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
        .defaultNow()
        .notNull(),
}).enableRLS()

/** Sessão de jogo numa sala: aberta enquanto houver ticks do mestre. */
const roomSessionsTable = pgTable('room_sessions', {
    id: serial('id').primaryKey(),
    roomId: integer('room_id')
        .references(() => roomsTable.id, { onDelete: 'set null' }),
    ownerId: text('owner_id')
        .references(() => user.id, { onDelete: 'set null' }),
    startedAt: timestamp('started_at', { mode: 'date', withTimezone: true })
        .defaultNow()
        .notNull(),
    lastTickAt: timestamp('last_tick_at', { mode: 'date', withTimezone: true }).notNull(),
    maxParticipants: integer('max_participants').notNull().default(1),
    minutesWith2plus: integer('minutes_with_2plus').notNull().default(0),
    qualifiedAt: timestamp('qualified_at', { mode: 'date', withTimezone: true }),
    isDemo: boolean('is_demo').notNull().default(false),
}, (table) => [
    index('room_sessions_room_tick_idx').on(table.roomId, table.lastTickAt),
    index('room_sessions_qualified_idx').on(table.qualifiedAt),
]).enableRLS()

/** Primeira experiência da conta (FT4/T2.3). */
const userOnboardingTable = pgTable('user_onboarding', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  sampleRoomId: integer('sample_room_id')
    .references(() => roomsTable.id, { onDelete: 'set null' }),
  sampleRoomVersion: integer('sample_room_version'),
  sampleCreatedAt: timestamp('sample_created_at', { mode: 'date', withTimezone: true }),
  state: jsonb('state').notNull().default({}),
  createdAt: timestamp('created_at', { mode: 'date', withTimezone: true }).defaultNow().notNull(),
}).enableRLS()

module.exports = {
  userOnboardingTable,
  analyticsEventsTable,
  userAcquisitionTable,
  roomSessionsTable,
  adminAuditLogTable,
  reportsTable,
  announcementsTable,
  user,
  session,
  account,
  verification,
  tokensTable,
  documentsTable,
  statusesTable,
  scenariosTable,
  scenesTable,
  roomsTable,
  roomPlayersTable,
  userPreferencesTable,
  relations,
  sql,
}
