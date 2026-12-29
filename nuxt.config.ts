// https://nuxt.com/docs/api/configuration/nuxt-config

// Endereço canônico do site. As redes sociais só leem `og:image` com URL absoluta.
// Lido no build para o <head> global; em runtime, `runtimeConfig.public.siteUrl` (NUXT_PUBLIC_SITE_URL).
const SITE_URL = (process.env.NUXT_PUBLIC_SITE_URL || 'https://www.vtt98se.com.br').replace(/\/+$/, '')
const SHARE_IMAGE = `${SITE_URL}/assets/screenshots/compartilhamento.jpg`

// Áreas privadas ou sem valor para buscadores. Vai como cabeçalho (vale também para a API e
// para páginas sem SSR). Não bloquear essas rotas no robots.txt: o robô precisa ler a resposta
// para ver o noindex.
const NOINDEX = { 'X-Robots-Tag': 'noindex, nofollow' }

export default defineNuxtConfig({
  runtimeConfig: {
    public: {
      siteUrl: SITE_URL,
    },
  },
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  modules: [
    '@nuxt/content',
    '@vercel/analytics'
  ],
  content: {
    // Usa o node:sqlite do Node (>= 22.5) em vez do addon nativo better-sqlite3: na Vercel o addon falha ao carregar
    // ("Module did not self-register") e toda consulta do @nuxt/content (blog e manual) respondia 500.
    experimental: { sqliteConnector: 'native' },
  },
  app: {
    head: {
      htmlAttrs: {
        lang: 'pt-BR'
      },
      title: 'VTT 98 SE - Virtual Tabletop Retrô para RPG de Mesa',
      link: [
        {rel: 'icon', type: 'image/x-icon', href: '/favicons/favicon-16x16.png'}
      ],
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content' },
        { name: 'theme-color', content: '#008080' },
        { name: 'description', content: 'Mesa virtual gratuita e leve para RPG de mesa com visual nostálgico de Windows 98, suporte a tokens, mapas e sincronização em tempo real.' },
        { property: 'og:site_name', content: 'VTT 98 SE' },
        { property: 'og:type', content: 'website' },
        { property: 'og:image', content: SHARE_IMAGE },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:image', content: SHARE_IMAGE }
      ]
    }
  },
  // A área de trabalho (gerenciador de janelas, Konva, áudio) só existe no navegador.
  // Renderizar essas rotas só no cliente evita incompatibilidades de hidratação;
  // o site público e o login continuam com SSR.
  routeRules: {
    // Cabeçalhos de segurança em todas as respostas. A CSP não restringe scripts (o Nuxt injeta
    // scripts inline sem nonce): cobre o que dá para fechar sem quebrar nada —
    // - frame-ancestors 'none' (+ X-Frame-Options): ninguém embute o app num iframe (clickjacking);
    // - img-src: imagens só do próprio site, do Vercel Blob e data:/blob: (prévias de upload, ícones
    //   do 98.css) — segunda barreira contra token apontando para servidor de terceiros;
    // - object-src/base-uri/form-action: nada de plugins, <base> forjado ou formulário para fora.
    // HSTS já é enviado pela Vercel no domínio.
    '/**': {
      headers: {
        'Content-Security-Policy': "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; img-src 'self' data: blob: https://*.public.blob.vercel-storage.com",
        'X-Frame-Options': 'DENY',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
      },
    },
    // As route rules do Nitro mesclam os `headers` com os de '/**' (os cabeçalhos de segurança continuam).
    '/dashboard': { ssr: false, headers: NOINDEX },
    '/dashboard/**': { ssr: false, headers: NOINDEX },
    '/rooms/**': { ssr: false, headers: NOINDEX },
    '/turnoff': { headers: NOINDEX },
    '/dev/**': { headers: NOINDEX },
    '/api/**': { headers: NOINDEX },
    '/confirmar-email': { headers: NOINDEX },
    '/esqueci-senha': { headers: NOINDEX },
    '/redefinir-senha': { headers: NOINDEX },
  },
  css: [
    '98.css',
    '~/assets/css/tokens.css',
    '~/assets/css/fonts.css'
  ],
  vite: {
    build: {
      cssMinify: 'esbuild'
    }
  }
})
