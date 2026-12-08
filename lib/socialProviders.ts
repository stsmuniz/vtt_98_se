/**
 * Provedores de login social (better-auth `socialProviders`). A ordem aqui é a ordem dos botões.
 * Um provedor só fica ativo quando as duas variáveis de ambiente dele estão definidas
 * (server/utils/socialProviders.ts); o cliente pergunta quais estão ativos em GET /api/social-providers.
 */
export const SOCIAL_PROVIDERS = [
    { id: 'google', label: 'Google', env: 'GOOGLE' },
    { id: 'discord', label: 'Discord', env: 'DISCORD' },
    { id: 'facebook', label: 'Facebook', env: 'FACEBOOK' },
    { id: 'twitter', label: 'X (Twitter)', env: 'TWITTER' },
] as const

export type SocialProviderId = typeof SOCIAL_PROVIDERS[number]['id']

export function socialProviderLabel(id: string): string {
    return SOCIAL_PROVIDERS.find(p => p.id === id)?.label ?? id
}

/**
 * Traduz o `?error=` com que o better-auth volta do fluxo OAuth (errorCallbackURL).
 * `null` = não mostrar nada (o usuário cancelou na tela do provedor).
 */
export function socialErrorMessage(code: string, description?: string): string | null {
    switch (code) {
        case 'access_denied':
            return null
        case 'email_not_verified':
            return 'O e-mail dessa conta ainda não foi confirmado. Enviamos uma mensagem de confirmação para ele: abra o link e depois entre de novo.'
        case 'email_not_found':
            return 'A conta escolhida não informou um endereço de e-mail. Use outra forma de entrar (no X/Twitter, confirme um e-mail na sua conta antes).'
        case 'account_not_linked':
            return 'Já existe uma conta do VTT 98 SE com esse e-mail. Entre com e-mail e senha e conecte esta conta em Iniciar > Usuário > Contas conectadas.'
        case 'account_already_linked_to_different_user':
            return 'Essa conta já está conectada a outro usuário do VTT 98 SE.'
        case 'BANNED_USER':
            return description || 'Esta conta foi suspensa.'
        case 'signups_paused':
            return 'Novos cadastros estão pausados temporariamente. Tente mais tarde.'
        case 'signup_disabled':
            return 'O cadastro por esse provedor está desativado.'
        default:
            return 'Não foi possível entrar com essa conta. Tente de novo.'
    }
}
