import { relations, sql } from 'drizzle-orm'
import type { StoredPreferences } from '../../lib/preferences'
import type { TokenStatusEntry } from '../../lib/tokenStatuses'
import type { SceneDrawing } from '../../lib/drawings'
import { bigserial, boolean, index, integer, jsonb, pgTable, serial, text, timestamp, unique } from 'drizzle-orm/pg-core'

export type { SceneDrawing } from '../../lib/drawings'

export type TokenStatus = 'normal' | 'machucado' | 'morrendo'

export type Attribute = {
    name: string
    value: string
}

export type SceneAttribute = Attribute & {
    visibility?: 'visible' | 'hidden'
    currentValue?: string
    maxValue?: string
    /** Exibe o atributo como barra sob o token na sala. */
    showBar?: boolean
    /** Escreve os números (atual/máximo) no meio da barra; o nome do atributo sempre aparece nela. */
    showBarValues?: boolean
    /** Cor da barra (#rrggbb); ausente = cor padrão pela posição do atributo. */
    barColor?: string
}

export type SceneToken = {
    id: number
    tokenId?: number
    baseName?: string
    name: string
    image: string
    x: number
    y: number
    scaleX: number
    scaleY: number
    width: number
    height: number
    opacity: number
    rotation: number
    attributes: Attribute[]
    /** Exibe o nome do token sobre ele na sala. */
    showName?: boolean
    /** Ausente = token. 'document' = miniatura de um Documento (abre a versão grande ao clicar). */
    kind?: 'token' | 'document'
    documentId?: number
    /** Documento: URL da versão grande (a miniatura fica em `image`). */
    fullImage?: string
}

export type RoomToken = Omit<SceneToken, "attributes"> & {
    /** Obsoleto: substituído por `statuses`. Pode existir em snapshots antigos; é ignorado. */
    status?: TokenStatus
    /** Condições temporárias aplicadas ao token (cópia de nome e cor do catálogo). */
    statuses?: TokenStatusEntry[]
    attributes: SceneAttribute[]
    userId?: typeof user.id
}

export type SceneInitiativeEntry = {
    name: string
    tokenId: typeof tokensTable.id
    value: string
}

export type RoomSceneSnapshot = {
    sceneId: typeof scenesTable.id
    width: number
    height: number
    tokens: RoomToken[]
    startingPosition?: { x: number; y: number } | null
    /** Desenhos sobre o mapa (ausente em snapshots antigos = nenhum). */
    drawings?: SceneDrawing[]
}

export type RoomPlayerRole = 'owner' | 'gm' | 'player' | 'spectator'

export const user = pgTable('user', {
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
    // Plugin `admin` do better-auth: papel ('user' | 'admin') e banimento.
    role: text('role'),
    banned: boolean('banned').default(false),
    banReason: text('ban_reason'),
    banExpires: timestamp('ban_expires', { mode: 'date' }),
}).enableRLS()

export const session = pgTable(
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
        /** Plugin `admin` (impersonar). Sem uso: a ação está desligada nas permissões. */
        impersonatedBy: text('impersonated_by'),
        userId: text('user_id')
            .notNull()
            .references(() => user.id, { onDelete: 'cascade' }),
    },
    (table) => [index('session_userId_idx').on(table.userId)],
).enableRLS()

export const account = pgTable(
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

export const verification = pgTable(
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

export const tokensTable = pgTable('tokens', {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    image: text('image').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    tags: jsonb('tags').$type<string[]>(),
    attributes: jsonb('attributes').$type<Attribute[]>(),
    userId: text('user_id')
        .notNull()
        .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
        .defaultNow(),
    updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true })
        .defaultNow()
        .$onUpdate(() => new Date()),
}, (table) => [index('tokens_user_id_idx').on(table.userId)]).enableRLS()

/**
 * Documento: imagem cadastrada pelo usuário (carta, pista, handout). Guarda duas versões geradas
 * no upload: miniatura (`image`, até 500 px, é o que aparece na mesa) e versão grande (`fullImage`,
 * até 2048 px, WebP). O arquivo original não é guardado.
 */
export const documentsTable = pgTable('documents', {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    image: text('image').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    fullImage: text('full_image').notNull(),
    fullWidth: integer('full_width').notNull(),
    fullHeight: integer('full_height').notNull(),
    tags: jsonb('tags').$type<string[]>(),
    userId: text('user_id')
        .notNull()
        .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
        .defaultNow(),
    updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true })
        .defaultNow()
        .$onUpdate(() => new Date()),
}, (table) => [index('documents_user_id_idx').on(table.userId)]).enableRLS()

/** Status personalizado do usuário (nome + cor). Os padrões ficam em `lib/tokenStatuses.ts`. */
export const statusesTable = pgTable('statuses', {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    color: text('color').notNull(),
    userId: text('user_id')
        .notNull()
        .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
        .defaultNow(),
}, (table) => [index('statuses_user_id_idx').on(table.userId)]).enableRLS()

export const scenariosTable = pgTable('scenarios', {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    image: text('image').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    tags: jsonb('tags').$type<string[]>(),
    userId: text('user_id')
        .notNull()
        .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
        .defaultNow(),
    updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true })
        .defaultNow()
        .$onUpdate(() => new Date()),
}, (table) => [index('scenarios_user_id_idx').on(table.userId)]).enableRLS()

export const scenesTable = pgTable('scenes', {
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
    tags: jsonb('tags').$type<string[]>(),
    tokens: jsonb('tokens').$type<SceneToken[]>(),
    /** Desenhos (formas, traços, textos) sobre o cenário, abaixo dos tokens. */
    drawings: jsonb('drawings').$type<SceneDrawing[]>(),
    startingPosition: jsonb('starting_position')
        .$type<{ x: number; y: number } | null>(),
    createdAt: timestamp('created_at', { mode: 'date' })
        .defaultNow(),
    updatedAt: timestamp('updated_at', { mode: 'date' })
        .defaultNow()
        .$onUpdate(() => new Date()),
}, (table) => [
    index('scenes_user_id_idx').on(table.userId),
    index('scenes_scenario_id_idx').on(table.scenarioId),
]).enableRLS()

/** Como o resultado de uma rolagem é mostrado na sala: janela, Joey (mascote) ou nada. */
export type DicePopupMode = 'window' | 'joey' | 'off'
export interface RoomSettings {
    dicePopup?: DicePopupMode
    /** Jogadores podem rolar dados? Ausente = sim (padrão). */
    allowPlayerRolls?: boolean
    /** O mestre precisa aprovar cada pessoa antes de ela entrar (depois de informar o nome)? Ausente = não. */
    requireApproval?: boolean
}

export const roomsTable = pgTable('rooms', {
    id: serial('id').primaryKey(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    password: text('password'),
    tags: jsonb('tags').$type<string[]>(),
    userId: text('user_id')
        .notNull()
        .references(() => user.id, { onDelete: 'cascade' }),
    sceneId: integer('scene_id')
        .references(() => scenesTable.id, { onDelete: 'set null' }),
    snapshot: jsonb('snapshot')
        .$type<RoomSceneSnapshot>(),
    initiative: jsonb('initiative')
        .$type<SceneInitiativeEntry[]>()
        .default([]),
    isOpen: boolean('is_open').notNull().default(true),
    /** Configurações de sala escolhidas pelo mestre (janela "Configurações de Sala"). */
    settings: jsonb('settings')
        .$type<RoomSettings>()
        .notNull()
        .default({}),
    createdAt: timestamp('created_at', { mode: 'date' })
        .defaultNow(),
    updatedAt: timestamp('updated_at', { mode: 'date' })
        .defaultNow()
        .$onUpdate(() => new Date()),
}, (table) => [
    index('rooms_user_id_idx').on(table.userId),
    index('rooms_scene_id_idx').on(table.sceneId),
]).enableRLS()

export const roomPlayersTable = pgTable(
    'room_players',
    {
        id: serial('id').primaryKey(),
        roomId: integer('room_id')
            .notNull()
            .references(() => roomsTable.id, { onDelete: 'cascade' }),
        userId: text('user_id')
            .notNull()
            .references(() => user.id, { onDelete: 'cascade' }),
        role: text('role').notNull().$type<RoomPlayerRole>(),
        joinedAt: timestamp('joined_at', { mode: 'date' })
            .defaultNow(),
    },
    (table) => [
        unique().on(table.roomId, table.userId),
        index('room_players_user_id_idx').on(table.userId),
    ],
).enableRLS()

/**
 * Preferências do usuário (Configurações). `data` guarda só o que o usuário
 * alterou; os padrões e a validação ficam em lib/preferences.ts.
 */
export const userPreferencesTable = pgTable('user_preferences', {
    userId: text('user_id')
        .primaryKey()
        .references(() => user.id, { onDelete: 'cascade' }),
    data: jsonb('data')
        .$type<StoredPreferences>()
        .notNull()
        .default({}),
    updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true })
        .defaultNow()
        .$onUpdate(() => new Date())
        .notNull(),
}).enableRLS()

export type ReportTargetType = 'room' | 'image' | 'user'
export type ReportReason = 'inappropriate' | 'copyright' | 'harassment' | 'spam' | 'other'
export type ReportStatus = 'open' | 'resolved' | 'dismissed'
export type AnnouncementSeverity = 'info' | 'warning'

/** Registro de toda ação de administrador que altera algo (quem, o quê, em quem, quando). */
export const adminAuditLogTable = pgTable('admin_audit_log', {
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
    details: jsonb('details').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
        .defaultNow()
        .notNull(),
}, (table) => [
    index('admin_audit_log_created_at_idx').on(table.createdAt),
    index('admin_audit_log_admin_id_idx').on(table.adminId),
]).enableRLS()

/** Denúncia feita por usuário ou visitante de sala (sala ou imagem da mesa). */
export const reportsTable = pgTable('reports', {
    id: serial('id').primaryKey(),
    targetType: text('target_type').notNull().$type<ReportTargetType>(),
    roomCode: text('room_code'),
    imageUrl: text('image_url'),
    /** Usuário denunciado (dono da sala), resolvido no servidor. */
    targetUserId: text('target_user_id')
        .references(() => user.id, { onDelete: 'set null' }),
    reason: text('reason').notNull().$type<ReportReason>(),
    message: text('message'),
    reporterUserId: text('reporter_user_id')
        .references(() => user.id, { onDelete: 'set null' }),
    reporterName: text('reporter_name'),
    status: text('status').notNull().default('open').$type<ReportStatus>(),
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
export const announcementsTable = pgTable('announcements', {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    severity: text('severity').notNull().default('info').$type<AnnouncementSeverity>(),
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

/** Valor aceito em `analytics_events.props`: nunca nome, e-mail, texto livre ou IP. */
export type AnalyticsProps = Record<string, string | number | boolean>

/** Evento de uso do produto (medição do funil). Retenção de 180 dias (job diário, FT7). */
export const analyticsEventsTable = pgTable('analytics_events', {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    ts: timestamp('ts', { mode: 'date', withTimezone: true })
        .defaultNow()
        .notNull(),
    type: text('type').notNull(),
    /** SET NULL: a conta excluída vira evento anônimo (a contagem histórica não muda). */
    userId: text('user_id')
        .references(() => user.id, { onDelete: 'set null' }),
    /** UUID aleatório do navegador (localStorage `vtt98_anon`); nunca e-mail, nome ou IP. */
    anonId: text('anon_id'),
    roomId: integer('room_id')
        .references(() => roomsTable.id, { onDelete: 'set null' }),
    props: jsonb('props').$type<AnalyticsProps>().notNull().default({}),
}, (table) => [
    index('analytics_events_type_ts_idx').on(table.type, table.ts),
    index('analytics_events_user_ts_idx').on(table.userId, table.ts),
    index('analytics_events_room_ts_idx').on(table.roomId, table.ts),
]).enableRLS()

/** Primeiro toque (origem) de cada conta, gravado na criação do usuário. */
export const userAcquisitionTable = pgTable('user_acquisition', {
    userId: text('user_id')
        .primaryKey()
        .references(() => user.id, { onDelete: 'cascade' }),
    utmSource: text('utm_source'),
    utmMedium: text('utm_medium'),
    utmCampaign: text('utm_campaign'),
    /** `?ref=` de parceiros/criadores. */
    ref: text('ref'),
    referrerHost: text('referrer_host'),
    landingPath: text('landing_path'),
    firstSeenAt: timestamp('first_seen_at', { mode: 'date', withTimezone: true }),
    /** credential | google | discord | facebook | twitter */
    method: text('method'),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
        .defaultNow()
        .notNull(),
}).enableRLS()

/** Sessão de jogo numa sala: aberta enquanto houver ticks do mestre (ver `roomSessions.ts`). */
export const roomSessionsTable = pgTable('room_sessions', {
    id: serial('id').primaryKey(),
    /** SET NULL: excluir a sala não apaga o histórico de sessões. */
    roomId: integer('room_id')
        .references(() => roomsTable.id, { onDelete: 'set null' }),
    /** Cópia de rooms.user_id no início da sessão. */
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

/** Estado livre da primeira experiência: checklist da janela Bem-vindo (FT6) e, no futuro, o tour. */
export type OnboardingState = Record<string, unknown>

/**
 * Primeira experiência da conta (FT4/T2.3). A linha existir = conta já inicializada: a Sala de
 * Exemplo automática não é criada de novo, nem se o usuário excluí-la (só "Restaurar" cria outra).
 */
export const userOnboardingTable = pgTable('user_onboarding', {
    userId: text('user_id')
        .primaryKey()
        .references(() => user.id, { onDelete: 'cascade' }),
    /** Cópia mais recente da Sala de Exemplo; SET NULL quando ela é excluída. */
    sampleRoomId: integer('sample_room_id')
        .references(() => roomsTable.id, { onDelete: 'set null' }),
    /** `version` do modelo (server/assets/sample-room.json) usado nessa cópia. */
    sampleRoomVersion: integer('sample_room_version'),
    sampleCreatedAt: timestamp('sample_created_at', { mode: 'date', withTimezone: true }),
    state: jsonb('state').$type<OnboardingState>().notNull().default({}),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true }).defaultNow().notNull(),
}).enableRLS()

export const userRelations =relations(user, ({ many, one }) => ({
    sessions: many(session),
    accounts: many(account),
    tokens: many(tokensTable),
    documents: many(documentsTable),
    scenarios: many(scenariosTable),
    scenes: many(scenesTable),
    ownedRooms: many(roomsTable),
    roomMemberships: many(roomPlayersTable),
    preferences: one(userPreferencesTable),
}))

export const sessionRelations = relations(session, ({ one }) => ({
    user: one(user, {
        fields: [session.userId],
        references: [user.id],
    }),
}))

export const accountRelations = relations(account, ({ one }) => ({
    user: one(user, {
        fields: [account.userId],
        references: [user.id],
    }),
}))

export const tokensRelations = relations(tokensTable, ({ one }) => ({
    user: one(user, {
        fields: [tokensTable.userId],
        references: [user.id],
    }),
}))

export const documentsRelations = relations(documentsTable, ({ one }) => ({
    user: one(user, {
        fields: [documentsTable.userId],
        references: [user.id],
    }),
}))

export const scenariosRelations = relations(scenariosTable, ({ many, one }) => ({
    scenes: many(scenesTable),
    user: one(user, {
        fields: [scenariosTable.userId],
        references: [user.id],
    }),
}))

export const scenesRelations = relations(scenesTable, ({ one, many }) => ({
    scenario: one(scenariosTable, {
        fields: [scenesTable.scenarioId],
        references: [scenariosTable.id],
    }),
    user: one(user, {
        fields: [scenesTable.userId],
        references: [user.id],
    }),
    roomsFromSource: many(roomsTable),
}))

export const roomsRelations = relations(roomsTable, ({ one, many }) => ({
    owner: one(user, {
        fields: [roomsTable.userId],
        references: [user.id],
    }),
    sourceScene: one(scenesTable, {
        fields: [roomsTable.sceneId],
        references: [scenesTable.id],
    }),
    players: many(roomPlayersTable),
}))

export const roomPlayersRelations = relations(roomPlayersTable, ({ one }) => ({
    room: one(roomsTable, {
        fields: [roomPlayersTable.roomId],
        references: [roomsTable.id],
    }),
    user: one(user, {
        fields: [roomPlayersTable.userId],
        references: [user.id],
    }),
}))

export const userPreferencesRelations = relations(userPreferencesTable, ({ one }) => ({
    user: one(user, {
        fields: [userPreferencesTable.userId],
        references: [user.id],
    }),
}))
