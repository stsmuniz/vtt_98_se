import { SOCIAL_PROVIDERS, type SocialProviderId } from '../../lib/socialProviders'

type ProviderCredentials = { clientId: string, clientSecret: string }

/** Credenciais dos provedores configurados (`<PROVEDOR>_CLIENT_ID` + `<PROVEDOR>_CLIENT_SECRET`). */
export function socialProviderCredentials(): Partial<Record<SocialProviderId, ProviderCredentials>> {
    const out: Partial<Record<SocialProviderId, ProviderCredentials>> = {}
    for (const p of SOCIAL_PROVIDERS) {
        const clientId = process.env[`${p.env}_CLIENT_ID`]?.trim()
        const clientSecret = process.env[`${p.env}_CLIENT_SECRET`]?.trim()
        if (clientId && clientSecret) out[p.id] = { clientId, clientSecret }
    }
    return out
}

/** Ids dos provedores ativos, na ordem dos botões. */
export function enabledSocialProviders(): SocialProviderId[] {
    const creds = socialProviderCredentials()
    return SOCIAL_PROVIDERS.filter(p => creds[p.id]).map(p => p.id)
}
