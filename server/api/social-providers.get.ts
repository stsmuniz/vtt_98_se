/** Provedores de login social ativos (os botões das telas de entrada/cadastro e das contas conectadas). */
export default defineEventHandler(() => ({ providers: enabledSocialProviders() }))
