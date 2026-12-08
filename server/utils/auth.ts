import { betterAuth } from "better-auth";
import { FLAG_MESSAGES, isFlagOn } from './featureFlags';
import { APIError, createAuthMiddleware, getOAuthState, getSessionFromCtx } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins/admin";
import { adminAccessControl, adminRoles } from "../../lib/adminAccess";
import { useDrizzle } from "./drizzle.ts"
import * as schema from "../db/schema"
import { sendPasswordResetMail, sendVerificationMail } from "./mailer"
import { collectUserAssets, purgeUserAssets, type UserAssets } from "./accountCleanup"
import { consumeRateLimit } from "./rateLimit"
import { recordSignup, type AuthHookContext } from "./acquisition"
import { socialProviderCredentials } from "./socialProviders"

const db = useDrizzle()

// Imagens/salas coletadas no beforeDelete (quando as linhas ainda existem) e
// limpas no afterDelete. Chave = id do usuário; a entrada vive só durante a
// requisição de exclusão.
const pendingCleanup = new Map<string, UserAssets>()

/**
 * Origens que podem chamar /api/auth/* (o better-auth responde 403 "Invalid origin" às demais).
 * Sem isso só a origem de BETTER_AUTH_URL funcionava: entrar por vtt98se.com.br falhava enquanto o
 * endereço *.vercel.app (o da env) funcionava. Entram: o domínio de produção, as URLs que a própria
 * Vercel injeta em cada deploy (produção, branch e deploy específico) e, opcionalmente,
 * BETTER_AUTH_TRUSTED_ORIGINS (lista separada por vírgula, ex.: um domínio novo).
 */
const PRODUCTION_ORIGINS = ['https://vtt98se.com.br', 'https://www.vtt98se.com.br']

export function trustedOrigins(): string[] {
    const asOrigin = (value?: string) => {
        if (!value) return null
        const url = value.trim()
        return /^https?:\/\//.test(url) ? url.replace(/\/+$/, '') : `https://${url}`
    }
    const fromEnv = (process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? '').split(',')
    const candidates = [
        process.env.BETTER_AUTH_URL,
        ...PRODUCTION_ORIGINS,
        process.env.VERCEL_URL,
        process.env.VERCEL_BRANCH_URL,
        process.env.VERCEL_PROJECT_PRODUCTION_URL,
        ...fromEnv,
    ]
    return [...new Set(candidates.map(asOrigin).filter((o): o is string => Boolean(o)))]
}

/**
 * Login social (Google, Discord, Facebook, X/Twitter): só entram os provedores com
 * `<PROVEDOR>_CLIENT_ID` e `<PROVEDOR>_CLIENT_SECRET` definidos. URL de retorno a cadastrar no
 * console de cada provedor: `https://<domínio>/api/auth/callback/<google|discord|facebook|twitter>`.
 * `requireEmailVerification`: a mesma regra do e-mail/senha — sem e-mail confirmado não há sessão.
 * Google e X só devolvem e-mail confirmado; o Facebook nunca diz que confirmou e o Discord às vezes
 * não confirmou: nesses casos o better-auth manda o nosso e-mail de confirmação e volta com
 * `?error=email_not_verified`.
 *
 * "Conectar…" (linkSocial, usuário já logado) é diferente: o better-auth recusa ligar uma conta
 * cujo e-mail o provedor não deu como confirmado ("untrusted provider"), o que impediria para
 * sempre conectar o Facebook. Ali o e-mail do provedor não é usado para nada (allowDifferentEmails,
 * e o e-mail do usuário não muda), então `verifiedOnExplicitLink` o dá como confirmado só nesse
 * fluxo. O `link` do state é gravado pelo servidor a partir da sessão, não vem do cliente. Não
 * usamos `trustedProviders`, que valeria também para o login e para a ligação implícita por e-mail.
 */
async function verifiedOnExplicitLink(): Promise<{ emailVerified?: true }> {
    const state = await getOAuthState()
    return state?.link ? { emailVerified: true } : {}
}

function socialProviders() {
    const creds = socialProviderCredentials()
    const base = { requireEmailVerification: true, mapProfileToUser: verifiedOnExplicitLink }
    return {
        ...(creds.google && { google: { ...creds.google, ...base, prompt: 'select_account' as const } }),
        ...(creds.discord && { discord: { ...creds.discord, ...base } }),
        ...(creds.facebook && { facebook: { ...creds.facebook, ...base } }),
        ...(creds.twitter && {
            twitter: {
                ...creds.twitter,
                ...base,
                // Sem e-mail confirmado no X o better-auth inventa um "@twitter.placeholder.invalid"
                // (e mandaria a confirmação para ele). E-mail vazio faz o retorno falhar com
                // `email_not_found`, que a tela de entrada explica.
                mapProfileToUser: async (profile: { data: { email?: string } }) => ({
                    email: profile.data.email ?? '',
                    ...await verifiedOnExplicitLink(),
                }),
            },
        }),
    }
}

/**
 * baseURL dinâmico: com BETTER_AUTH_URL fixo, entrar pelo Google em vtt98se.com.br quando a env
 * aponta para outro domínio (www., *.vercel.app) quebrava — o cookie de estado do OAuth fica no
 * domínio da página e o retorno do provedor caía no outro, sem ele. Agora as URLs (retorno do OAuth,
 * links dos e-mails) usam o domínio da própria requisição, se ele estiver entre as origens
 * confiáveis; senão (ou sem requisição, ex.: e-mail disparado pelo admin), BETTER_AUTH_URL.
 */
function baseURLConfig() {
    const hosts = trustedOrigins().map((o) => { try { return new URL(o).host } catch { return null } })
    const allowedHosts = [...new Set(hosts.filter((h): h is string => Boolean(h)))]
    const onVercel = Boolean(process.env.VERCEL_ENV) && process.env.VERCEL_ENV !== 'development'
    return {
        allowedHosts,
        fallback: process.env.BETTER_AUTH_URL,
        protocol: onVercel ? 'https' as const : 'auto' as const,
    }
}

/** Conta só com login social (sem senha) precisa de um login recente para ser excluída. */
const RECENT_LOGIN_MS = 10 * 60 * 1000

export const auth = betterAuth({
    baseURL: baseURLConfig(),
    trustedOrigins: trustedOrigins(),
    socialProviders: socialProviders(),
    // Erros do OAuth sem errorCallbackURL conhecido (ex.: estado expirado/ausente) iam para a página
    // crua /api/auth/error; a tela de entrada traduz o ?error= (socialErrorMessage).
    onAPIError: { errorURL: '/login' },
    account: {
        // Os tokens de acesso dos provedores não são usados pelo app, mas o better-auth os guarda na
        // tabela `account`: ficam criptografados (com BETTER_AUTH_SECRET), como diz a Política de Privacidade.
        encryptOAuthTokens: true,
        accountLinking: {
            enabled: true,
            // Entrar com um provedor cujo e-mail é o de uma conta existente só conecta as duas se o
            // provedor confirmou o e-mail e a conta local também está confirmada (padrão do better-auth).
            // Conectar pela janela da conta (usuário já logado) aceita e-mail diferente — é comum o
            // e-mail do Discord não ser o mesmo.
            allowDifferentEmails: true,
        },
    },
    // Limite de tentativas (login, cadastro, redefinir senha...). O padrão do better-auth guarda a
    // contagem em memória, que não é compartilhada entre as instâncias serverless da Vercel — cada
    // instância nova zerava o contador. Aqui o contador vive no Upstash (server/utils/rateLimit.ts),
    // com as regras padrão do better-auth (ex.: /sign-in 3 a cada 10 s por IP) e 100/min nas demais
    // rotas. Ligado só em produção (padrão do better-auth); Redis fora do ar libera.
    rateLimit: {
        window: 60,
        max: 100,
        customStorage: {
            consume: (key, rule) => consumeRateLimit({ key: `auth:${key}`, max: rule.max, window: rule.window }),
        },
    },
    hooks: {
        // Excluir conta exige a senha NO SERVIDOR. Sem isso o better-auth aceita o pedido sem
        // senha quando a sessão é recente (menos de 1 dia): quem pegasse um navegador logado
        // apagaria a conta com uma requisição. O cliente manda a senha sempre que a conta tem uma.
        // Conta sem senha (só login social): em vez da senha, exige ter entrado há pouco
        // (RECENT_LOGIN_MS) — o "1 dia" do better-auth deixaria o mesmo buraco.
        before: createAuthMiddleware(async (ctx) => {
            // Chave geral `signups` (T4.4) para o cadastro por e-mail; o social é barrado em
            // databaseHooks.user.create.before.
            if (ctx.path === '/sign-up/email' && !(await isFlagOn('signups'))) {
                throw new APIError('SERVICE_UNAVAILABLE', { code: 'SIGNUPS_PAUSED', message: FLAG_MESSAGES.signups })
            }
            if (ctx.path !== '/delete-user') return
            const password = (ctx.body as { password?: unknown } | undefined)?.password
            if (typeof password === 'string' && password) return
            const session = await getSessionFromCtx(ctx)
            if (!session) return // a própria rota responde 401
            const credential = await ctx.context.internalAdapter.findCredentialAccount(session.user.id)
            if (credential?.password) {
                throw new APIError('BAD_REQUEST', { message: 'Informe a sua senha para excluir a conta.' })
            }
            if (Date.now() - new Date(session.session.createdAt).getTime() > RECENT_LOGIN_MS) {
                throw new APIError('FORBIDDEN', {
                    code: 'RECENT_LOGIN_REQUIRED',
                    message: 'Por segurança, saia e entre de novo e, em até 10 minutos, tente excluir a conta outra vez.',
                })
            }
        }),
    },
    databaseHooks: {
        user: {
            create: {
                // Chave geral `signups` (T4.4) para contas criadas pelo login social: o better-auth
                // volta para a página com `?error=signups_paused` (ver lib/socialProviders.ts).
                before: async () => {
                    if (!(await isFlagOn('signups'))) {
                        throw new APIError('SERVICE_UNAVAILABLE', { code: 'signups_paused', message: FLAG_MESSAGES.signups })
                    }
                },
                // Medição (FT2/T1.4): origem da conta (cookie `vtt98_ft`) e evento `signup_completed`.
                // Roda depois do commit; `recordSignup` não espera a gravação e nunca lança, porque
                // um erro aqui seria relançado pelo better-auth e derrubaria o cadastro.
                after: async (user, ctx) => {
                    recordSignup(user.id, ctx as AuthHookContext | null)
                },
            },
        },
    },
    // Papel de administrador (coluna `user.role`) e banimento (`user.banned`): conta banida não
    // consegue abrir sessão. As permissões (lib/adminAccess.ts) deixam de fora "impersonar".
    // As ferramentas de administração usam as rotas próprias em /api/v1/admin/** (com
    // requireAdmin + log de auditoria), não as rotas /api/auth/admin/* do plugin.
    plugins: [
        admin({
            ac: adminAccessControl,
            roles: adminRoles,
            bannedUserMessage: 'Esta conta foi suspensa. Se você acha que isso é um engano, fale com o suporte.',
        }),
    ],
    database: drizzleAdapter(db, {
        schema,
        provider: "pg"
    }),
    emailAndPassword: {
        enabled: true,
        // Sem e-mail confirmado não há sessão: o login responde 403 EMAIL_NOT_VERIFIED e a tela
        // leva o usuário a /confirmar-email, onde ele pede um novo e-mail de confirmação.
        requireEmailVerification: true,
        resetPasswordTokenExpiresIn: 60 * 60,
        // Trocar a senha encerra as sessões abertas (quem a roubou perde o acesso).
        revokeSessionsOnPasswordReset: true,
        sendResetPassword: async ({ user, url }) => {
            await sendPasswordResetMail(user, url)
        },
    },
    emailVerification: {
        sendOnSignUp: true,
        autoSignInAfterVerification: true,
        expiresIn: 60 * 60,
        sendVerificationEmail: async ({ user, url }) => {
            await sendVerificationMail(user, url)
        },
    },
    user: {
        // Excluir conta (Usuário > Excluir conta). O cliente envia a senha
        // (authClient.deleteUser({ password })), que o better-auth confere — e o hook
        // `before` acima recusa o pedido sem senha (ou, em conta só social, sem login recente). As
        // linhas do banco são apagadas pelo ON DELETE CASCADE; imagens do Blob e
        // salas no Redis são limpas pelos hooks abaixo.
        deleteUser: {
            enabled: true,
            beforeDelete: async (user) => {
                pendingCleanup.set(user.id, await collectUserAssets(user.id))
            },
            afterDelete: async (user) => {
                try {
                    await purgeUserAssets(pendingCleanup.get(user.id))
                } finally {
                    pendingCleanup.delete(user.id)
                }
            },
        },
    },
})
