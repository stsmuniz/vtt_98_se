# FT5 — Convites e descoberta

**Quando:** semanas 4 e 5 (28/12/2026 a 10/01/2027) · **Esforço:** ≈ 5 h · **Portão:** B

**Objetivo:**
- o link de uma sala, colado no WhatsApp ou no Discord, aparece como um convite bonito;
- o mestre convida sem sair da sala;
- cada jogador vira um canal de aquisição medido;
- o site público fica indexável.

**Pré-requisitos:**
- Portão A aprovado;
- T1.4 (UTM) e T3.2 (`og:image` absoluto e `noindex`).

**Ordem:** T3.1 → T3.3 → T3.4 → T3.5 → T6.2.

---

## T3.1 Card de convite da sala (P0, 1,5 h)

**O problema:** `/rooms/**` tem `ssr: false`. Os robôs de pré-visualização recebem a casca SPA com as metatags genéricas do `nuxt.config.ts` e não rodam JavaScript.

**Solução:** um plugin Nitro, `server/plugins/room-og.ts`, com `nitroApp.hooks.hook('render:html', (html, { event }) => { ... })`.
- [verificar] que o hook roda para rotas `ssr: false`. Se não rodar, a alternativa é uma `routeRule` específica ou um middleware que reescreve o `<head>` da resposta de `/rooms/:code`.
- Para caminhos `/rooms/:code`, consultar a sala pelo `code` (nome, se tem senha, `isOpen`). É 1 consulta por carregamento de página, um custo aceitável.
- **Substituir**, e não acrescentar, as tags `og:title`, `og:description`, `og:image`, `og:url` e `twitter:*`: muitos robôs usam a primeira tag que encontram. [verificar no Sharing Debugger]

**Conteúdo do card:**

| Tag | Sala sem senha | Sala com senha ou fechada |
| --- | --- | --- |
| `og:title` | `Convite: <nome da sala> — VTT 98 SE` | `Convite para uma mesa de RPG — VTT 98 SE` (sem o nome) |
| `og:description` | "Entre na mesa pelo navegador, sem cadastro." | igual |
| `og:image` | `/assets/og/convite.png` (1200×630, estilo Win98, URL absoluta) | igual |

- **Escape HTML obrigatório no nome da sala.** É texto do usuário dentro do `<head>`; sem escape, vira XSS.
- Nunca colocar senha, código de acesso ou nome de jogador no card.

**Pronto quando:** um link de sala colado no WhatsApp, no Discord e no Telegram mostrar o card, e uma sala com senha aparecer sem o nome.

## T3.3 Janela "Convidar jogadores" (P0, 1,5 h)

**Hoje:** só existe "Copiar link" no menu de contexto da pasta Salas (`copyRoomLink` em `composables/useResourceActions.ts`, que mostra um alerta). Dentro da sala, não há atalho.

**O que fazer:**
- Novo `EditorInviteWindow` (`<DesktopInlineWindow v-model:open>`), aberto por **Arquivo > Convidar jogadores…** e por um botão na barra de ferramentas da sala, visível só para o mestre.
- **Conteúdo da janela:**
  - o link num campo somente leitura, selecionado ao receber foco;
  - **Copiar** (área de transferência + `invite_link_copied`, `source: janela`);
  - **WhatsApp**: `https://wa.me/?text=` + mensagem codificada, por exemplo "Vem jogar comigo no VTT 98 SE: <link>" (`source: whatsapp`);
  - **Compartilhar…**: Web Share API, só se `navigator.share` existir (`source: share`).
- **Texto de contexto**, conforme a sala:
  - com senha: "Esta sala tem senha: envie a senha separadamente";
  - com aprovação: "Você vai aprovar cada pessoa que entrar";
  - fechada: aviso para reabrir.
- O `copyRoomLink` da pasta passa a registrar `invite_link_copied` com `source: pasta`.
- **Ajuda:** atualizar o capítulo 07 do manual e mapear o id da janela em `HELP_TOPIC_BY_*` (`app/layouts/desktop.vue`) para o capítulo `salas`.

**Pronto quando:** o mestre copiar o link sem sair da sala e cada botão registrar o seu `source`.

## T3.4 Rodapé do jogador com UTM (P0, 0,5 h)

- Só para quem **não** é o dono: um texto discreto na barra de status da sala, "Feito com VTT 98 SE — crie a sua mesa".
- Link para `/?utm_source=convite&utm_medium=sala&utm_campaign=rodape-jogador`, abrindo em nova aba.
- Nada de pop-up, e nunca na tela do mestre.

**Pronto quando:** abrir a sala como jogador mostrar o link, e um cadastro feito a partir dele aparecer com `utm_source = convite` no Funil.

## T3.5 Teste dos cards (P0, 0,5 h)

- **Onde testar:**
  - WhatsApp (Android e Web), Discord, Telegram;
  - [Sharing Debugger do Facebook](https://developers.facebook.com/tools/debug/), que serve também para forçar uma nova leitura;
  - X e Bluesky.
- **Páginas:** home, um post do blog, uma sala sem senha e uma sala com senha.
- **Cache:** o WhatsApp guarda o card por URL. Para testar de novo, acrescente `?v=2`.

**Pronto quando:** houver uma captura de cada combinação de canal e página, anotada no README.

## T6.2 Sitemap, robots, canonical e Search Console (P0, 1 h)

- **Sitemap:** `server/routes/sitemap.xml.ts` gera o XML com as páginas públicas estáticas (`/`, `/about`, `/screenshots`, `/support`, `/blog`, `/privacidade`, `/termos`) e os posts do blog, lidos no servidor pelo @nuxt/content (`queryCollection(event, 'blog')` [verificar a API do servidor no @nuxt/content 3]). `lastmod` é a data do post.
- **`public/robots.txt`:** acrescentar `Disallow: /api/` e `Sitemap: https://www.vtt98se.com.br/sitemap.xml`. Não bloquear `/rooms/`, que já tem `noindex` pelo cabeçalho.
- **Canonical:** no layout `website` (`app/layouts/website.vue`), `useHead({ link: [{ rel: 'canonical', href: absoluteUrl(route.path) }] })`, com `absoluteUrl` de `app/utils/siteUrl.ts` (T3.2).
- **`og:url`** no mesmo lugar e com o mesmo valor: `useSeoMeta({ ogUrl: absoluteUrl(route.path) })`. O Sharing Debugger acusa a falta dele desde a T3.2. O `fb:app_id` que ele também pede é opcional (só serve para o Facebook Insights): ignorar.
- **Search Console:** propriedade de domínio verificada por registro TXT no DNS. Enviar o sitemap e depois importar no Bing Webmaster Tools.

**Pronto quando:** o sitemap validar sem erros, o Search Console aceitar o envio e cada página pública tiver um canonical com `www`.

---

## Ao concluir a FT5

- [ ] Marcar as tarefas no README.
- [ ] Manual: capítulo 07 (Convidar jogadores).
