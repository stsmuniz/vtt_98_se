/** Imagem padrão de compartilhamento (1200×630; mesmas medidas declaradas no <head> global). */
export const SHARE_IMAGE_PATH = '/assets/screenshots/compartilhamento.jpg'

/**
 * URL absoluta no endereço canônico do site (`runtimeConfig.public.siteUrl`).
 * Use para `og:image`/`twitter:image`: as redes sociais ignoram caminhos relativos.
 */
export function absoluteUrl(path: string): string {
  const base = useRuntimeConfig().public.siteUrl as string
  return `${base}${path.startsWith('/') ? path : `/${path}`}`
}
