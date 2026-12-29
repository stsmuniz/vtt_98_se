<!-- onp-spec:documentation-contract=v1 -->

# Pesquisa de produto: mobile

> feature: mobile
> status: revisado

[PRD](prd.md) · [ADR](adr.md) · [TDD](design.md) · [Spec](spec.md) · [Tarefas](tasks.md)

## Pergunta e hipótese

**Pedido (palavras do cliente):** analisar o projeto no estado atual, levantar as mudanças necessárias para melhorar o uso no mobile e detalhar o que precisa ser alterado para que cada mudança possa ser desenvolvida.

**Pergunta:** o que, no código de hoje, impede ou atrapalha o uso em telefones (≈ 360–430 px) e tablets?

**Hipótese falsificável:** o app foi desenhado para mouse e teclado. A moldura de janelas já tem uma base móvel (janelas maximizam abaixo de 768 px, arrasto por Pointer Events), mas o conteúdo (mapa, menus, lista de pastas, diálogos) depende de hover, clique duplo, botão direito, atalhos e alvos de 14–24 px. Se for verdade, um jogador que chega pelo link no celular não consegue dar zoom no mapa, abrir o menu de um token nem alcançar o rodapé de vários diálogos. A auditoria abaixo confirma isso por leitura de código.

**Decisão que a evidência informa:** o que entra na primeira entrega (FT6/T2.6, "só o que impede jogar") e o que vira trabalho posterior (Fase 9 do rework, VTT98CE).

## Método e limites

- Auditoria **estática** por três leituras independentes do código (casca do desktop, mapa e sala, site/auth/entrada), em 29/12/2026, sobre o commit `d24658e`. Foram lidos os arquivos citados; Konva foi lido em `node_modules/konva` 10.3.
- **Nada foi executado em aparelho.** Itens marcados "verificar" dependem de teste em Chrome Android e Safari iOS (tarefa T-028).
- Severidade: **bloqueador** = impede usar no celular; **maior** = prejudica muito; **menor** = polimento.
- Os números de linha são de `d24658e` e vão se deslocar; use-os só para localizar.

## Concorrentes e alternativas

| Produto / alternativa | Comportamento observado | Fonte primária | Data da consulta | Limitações |
|---|---|---|---|---|
| Estado atual do VTT 98 SE | Janelas maximizam abaixo de 768 px; mapa sem pinça; menu do token só por botão direito | Código (este documento) | 29/12/2026 | Não testado em aparelho |
| Outros VTTs com cliente móvel | **Não pesquisado nesta rodada.** | — | — | Pesquisa de concorrentes fica como pendência (Q-009); nenhuma conclusão sobre eles é tirada aqui |
| Fazer nada | O jogador de celular não consegue dar zoom no mapa nem abrir o menu do token | Código | 29/12/2026 | Custo de adoção: convite por WhatsApp abre no celular |

## Evidências e dados

Os achados abaixo vêm das três leituras. IDs `M-SHELL-n`, `M-CANVAS-n` e `M-SITE-n`. A coluna **Tarefa** diz onde cada um será tratado (ver [tasks.md](tasks.md)). "—" = sem ação necessária.

**Duplicatas entre as leituras** (tratadas uma vez): M-SHELL-4 = M-SITE-10 (alvos de toque); M-SHELL-6 = M-SITE-14 (clique duplo); M-SHELL-10 = M-SITE-23 = M-CANVAS-12 (zoom de interface); M-SHELL-1 = M-SITE-34 (minSize maior que a tela); M-SHELL-3 = M-SITE-35 (alças de 6 px); M-SHELL-11 = M-SITE-1 = M-SITE-13 (viewport/teclado); M-SHELL-5 e M-CANVAS-08 (pressão longa).

### A. Casca do desktop (janelas, menus, barra de tarefas)

| ID | Achado | Sev. | Tarefa |
|---|---|---|---|
| M-SHELL-1 | Janela com `maximizable=false` nunca maximiza no celular e `clampRect` deixa o `minSize` vencer a tela (`useWindowManager.ts:130-139,182,187,328`). Diálogos fixos como `room-wizard`, `settings`, `user-account` (≥ 360×460) ficam com o rodapé inalcançável em paisagem | bloqueador | T-006 |
| M-SHELL-2 | Limite móvel só olha a largura (< 768). Celular em paisagem (640–932 px) e tablet retrato (768–834) ficam com janelas flutuantes; altura não é reajustada ao girar | maior | T-006 |
| M-SHELL-3 | Alças de redimensionar com 6 px (`Window.vue:197-207`); inúteis ao dedo | maior | T-006 |
| M-SHELL-4 | Alvos pequenos: botões da barra de título 16×14, taskbar ~24 px, itens de menu ~20–22 px, checkbox 12–13 px | maior | T-004 |
| M-SHELL-5 | Menus de contexto só por botão direito; `ContextMenu.vue:3` cita "toque longo" mas não há código (barra de tarefas, ListView, admin) | maior | T-009 |
| M-SHELL-6 | Abrir ícone ou item de pasta só por `dblclick` (`Icons.vue:384`, `ListView.vue:462`); iOS não é confiável | maior | T-010 |
| M-SHELL-7 | Dicas por `title=` e `mouseenter` (dados, toolbox, barra de tarefas); submenu por `pointerenter` com atraso de 300 ms pode correr com o toque | maior | T-011, T-007 |
| M-SHELL-8 | Funções só no teclado: F1, Alt+W, Ctrl+S, F2, Delete. Tela cheia só no menu do visitante | maior | T-012 |
| M-SHELL-9 | Iniciar e submenus sem `max-height`; em 360 px o submenu cobre o pai; barra de tarefas sem overflow com muitas janelas | maior | T-007, T-008 |
| M-SHELL-10 | `zoom` na `body` com escala "auto" `round(dpr)/dpr`: em dpr 2,625 vira 1,14 (fonte pixel borrada); opções 1,5 e 2 aparecem por densidade, não por largura | maior | T-005 |
| M-SHELL-11 | Viewport só `width=device-width, initial-scale=1`; sem `viewport-fit`, safe-area, `dvh`, `overscroll-behavior`, `interactive-widget` | maior | T-003 |
| M-SHELL-12 | Regra da grade de 16 px impede encolher fonte; falta `text-size-adjust`; banner do Iniciar gasta 24 px | menor | T-003, T-008 |
| M-SHELL-13 | Barra de menus quebra linha (`flex-wrap`) e come altura | menor | T-007 |
| M-SHELL-14 | `Popup.vue` usa `window.innerWidth`, não `visualViewport` | menor | T-007 |
| M-SHELL-15 | `wm.focus` reordena o DOM durante o arrasto; pode cancelar a captura do ponteiro (verificar) | menor | T-006 |
| M-SHELL-16 | Desbloqueio de áudio em `pointerdown`/`keydown`; iOS exige `click`/`touchend` (verificar) | menor | T-012 |
| M-SHELL-17 | Joey flutuante pode cobrir taskbar em tela pequena (verificar) | menor | T-008 |

### B. Mapa, sala e editor

| ID | Achado | Sev. | Tarefa |
|---|---|---|---|
| M-CANVAS-01 | Sem pinça: zoom só por `wheel` e pelo campo/botões (`Stage.vue:376-393,404-416`) | bloqueador | T-014 |
| M-CANVAS-02 | Sem `touch-action: none` no contêiner Konva; o navegador pode rolar, dar zoom na página ou recarregar (`Stage.vue:955-965`) | bloqueador | T-013 |
| M-CANVAS-03 | Pan e desenho usam `touchmove` passivo e só `touchend`; `touchcancel` deixa estado preso | maior | T-013 |
| M-CANVAS-04 | Segundo dedo reinicia o pan e o mapa "pula"; sem proteção durante arrasto de token | maior | T-014 |
| M-CANVAS-05 | Limiar de 4 px (pan) e 3 px (Konva) confunde toque com arrasto | menor | T-013 |
| M-CANVAS-06 | Com ferramenta de desenho ativa não há como mover a câmera no toque | menor | T-014 |
| M-CANVAS-07 | Âncoras do transformer 10 px; alça de escala 20 px; barras de atributo 14 px; selos 14 px | bloqueador | T-015 |
| M-CANVAS-08 | Menu de contexto do token e dos desenhos só por botão direito: virar, girar, remover, configurar, abrir documento, denunciar ficam inalcançáveis; token só tem `dblclick`, não `dbltap` | bloqueador | T-015 |
| M-CANVAS-09 | Posição do menu usa `e.evt.clientX/Y` (indefinido em toque) e não divide pelo zoom | menor | T-015 |
| M-CANVAS-10 | Botões −/+ das barras só aparecem em `mouseenter`; passo de 5 com Shift | maior | T-015 |
| M-CANVAS-11 | Nome dos selos de status só em tooltip por hover | menor | T-015 |
| M-CANVAS-12 | `canvasPoint`/`dragBarTo` supõem px de tela = px do canvas; com `zoom` ≠ 1 desenho e ping podem sair deslocados (verificar) | menor | T-013, T-005 |
| M-CANVAS-13 | Desenho usa mouse+touch, não Pointer Events; sem rejeição de palma; mouse "fantasma" após toque dispara duas vezes (ping, balde, conta-gotas) | maior | T-013 |
| M-CANVAS-14 | `touchend` sem `touchcancel` encerra o desenho; prévia nunca limpa | maior | T-013 |
| M-CANVAS-15 | Cor secundária (botão direito) inalcançável no toque | maior | T-017 |
| M-CANVAS-16 | Shift (45°/quadrado) sem equivalente | menor | T-017 |
| M-CANVAS-17 | "Apontar" pode enviar duas vezes (mouse fantasma); só o mestre aponta | maior | T-013, T-017 |
| M-CANVAS-18 | Texto: Enter confirma e Shift+Enter quebra linha (impossível no teclado virtual); `fit()` recentra com o teclado; `@mousedown.prevent` na toolbox | maior | T-017 |
| M-CANVAS-19 | Delete, Esc e outros sem botão; Desfazer/Refazer já têm botão | maior | T-016 |
| M-CANVAS-20 | Toolbox é coluna fixa de 64 px com botões de 26 px e amostras de 13 px (18% de 360 px) | maior | T-017 |
| M-CANVAS-21 | Janelas da sala maximizadas cobrem o mapa; rolador com controles de 2 rem | maior | T-019 |
| M-CANVAS-22 | Botões do `ZoomControl` e barra de status pequenos | menor | T-019 |
| M-CANVAS-23 | `ImageViewerApp` rastreia um ponteiro só; sem pinça | maior | T-018 |
| M-CANVAS-24 | Sem `visibilitychange`/`online`/`pageshow`/vigia no stream; sem reposição de eventos perdidos; sem aviso de reconexão | maior | T-021 |
| M-CANVAS-25 | `beforeunload` não é confiável no celular; sem salvar em `hidden`/`pagehide` | menor | T-021 |
| M-CANVAS-26 | Fundo de até 4096 px (~64 MB decodificado); canvases tingidos por token em resolução cheia; `tokenGroups` recalcula tudo a cada passo de zoom; 5 camadas (limite do Konva) | maior | T-022 |
| M-CANVAS-27 | Rotação e teclado refazem o ajuste só com `autoFit`; `clampOffset` pode deixar a cena fora da tela | menor | T-022 |

### C. Site público, entrada e login

| ID | Achado | Sev. | Tarefa |
|---|---|---|---|
| M-SITE-1 | Sem `viewport-fit=cover` e safe-area; barra de tarefas colada no indicador do iPhone | maior | T-003 |
| M-SITE-2 | Só 8 `@media` no app inteiro; sem convenção única de "mobile" | maior | T-002 |
| M-SITE-3 | `error.vue` com `100vh`; texto de ajuda de teclado | menor | T-027 |
| M-SITE-4 | ~~`/turnoff` com 64 px estoura 360 px~~ **NÃO CONFIRMADO** no navegador emulado: o texto cabe; só é cortado pelo aviso de medição (ver "Bateria no navegador emulado") | — | sem ação |
| M-SITE-5 | Bloco Dicey + balão espremido em ≤ 480 px | menor | T-027 |
| M-SITE-6 | Selos 88×31 inline (~6 KB em toda página) | menor | T-024 |
| M-SITE-7 | Tabelas legais já têm rolagem; só células com URL longa | menor | T-027 |
| M-SITE-8 | Rótulo de 136 px no login deixa o campo com ~160 px | menor | T-026 |
| M-SITE-9 | Diálogo de senha/nome da sala dentro da janela da sala: moldura dupla | menor | T-020 |
| M-SITE-10 | Alvos pequenos (ver M-SHELL-4); fechar do Lightbox 32 px; links do rodapé 18 px | maior | T-004 |
| M-SITE-11 | Campos já em 16/18 px; seletores novos podem escapar do ajuste | menor | T-026 |
| M-SITE-12 | `autofocus` em 12 pontos abre o teclado do Android e cobre o botão | maior | T-020 |
| M-SITE-13 | Teclado virtual vs `position:fixed; inset:0` sem `visualViewport`/`interactive-widget` | maior | T-003, T-020 |
| M-SITE-14 | Pastas só abrem com clique duplo (ver M-SHELL-6) | maior | T-010 |
| M-SITE-15 | Submenus por `pointerenter`; F1/Alt+W sem toque | maior | T-007 |
| M-SITE-16 | Lightbox ampliado carrega PNG (até 1,8 MB) mesmo em rede móvel | maior | T-024 |
| M-SITE-17 | Captura de 854 px fica ilegível em 328 px; sem como ampliar dentro do `<dialog>` | maior | T-027 |
| M-SITE-18 | `lockScroll` não segura o fundo no iOS | menor | — |
| M-SITE-19 | Logo sem `width/height`; GIF do Dicey sem lazy | menor | T-024 |
| M-SITE-20 | Nenhum recurso de PWA (manifest, theme-color, apple-touch-icon); ícone declarado `image/x-icon` mas é PNG | maior | T-025 |
| M-SITE-21 | CSP não bloqueia manifest | menor | — |
| M-SITE-22 | Sem tratamento de orientação; retrato de 360×640 sobra ~100 px de moldura | maior | T-027 |
| M-SITE-23 | Escala automática da interface (ver M-SHELL-10) | menor | T-005 |
| M-SITE-24 | Filtro `no-aa` no `.website-wrapper` inteiro: rasteriza a página, risco de tiles em branco e queda de FPS em páginas longas (verificar no iOS) | maior | T-023 |
| M-SITE-25 | Sem `preload` de fonte; TTF sem `woff2`/subset (Liberation Sans ~400 KB cada) | maior | T-023 |
| M-SITE-26 | PNGs de até 1,8 MB nas rotas públicas; `setup_wallpaper.png` 556 KB carregado no mobile | maior | T-024 |
| M-SITE-27 | Sem linha de base de bundle; sem tela de carregamento no SPA (`ssr:false`) | menor | T-024 |
| M-SITE-28 | Aviso de medição cobre ~35–40% da primeira tela; sobe 36 px no site sem taskbar | menor | T-024 |
| M-SITE-29 | Login social por redirecionamento (bom), mas Google bloqueia webviews (Instagram, Facebook, TikTok, WhatsApp) com `disallowed_useragent` | maior | T-026 |
| M-SITE-30 | E-mail sem `inputmode`/`autocapitalize`/`autocorrect`; 3 botões na mesma linha | menor | T-026 |
| M-SITE-31 | Retorno de e-mail abre em outro contexto de cookies | menor | T-026 |
| M-SITE-32 | Convite aberto em webview carrega a SPA inteira; identidade do visitante pode não persistir | menor | T-026 |
| M-SITE-33 | `/dashboard` é só a área de trabalho; ícones sem rolagem em paisagem curta | maior | T-008 |
| M-SITE-34 | `minSize` maior que a tela (ver M-SHELL-1) | maior | T-006 |
| M-SITE-35 | Arrasto e alças ativos em janela maximizada (ver M-SHELL-3) | menor | T-006 |
| M-SITE-36 | `MessageBox` cabe em 360 px | — | — |

### Já bom (não refazer)

Janelas maximizam abaixo de 768 px; arrasto e redimensionamento por Pointer Events com `touch-action: none`; barra de menus abre por `pointerdown`; `Popup.vue` compensa `zoom`; Lightbox usa `dvh` e `<dialog>` nativo; campos em 16 px (sem zoom automático do iOS); tabelas legais com rolagem; Desfazer/Refazer com botão; `LogonScreen` já usa `dvh`.

**Relação com o plano existente:** `docs/preparacao/FT6-primeiros-passos-e-celular.md` (T2.6) já manda auditar em 360×640, decidir entre pinça e botões grandes, e **corrigir só o que impede jogar**, deixando o resto para a Fase 9 do rework (VTT98CE, em espera). A seção "Pendências do celular" do README está vazia; esta pesquisa a alimenta (T-028).

## Viabilidade matemática e estatística

Sem dados de uso móvel no repositório: não há linha de base de sessões por dispositivo, taxa de entrada na sala ou tempo até o mapa. O catálogo `analytics_events` (FT2) não registra tipo de aparelho. **Inconclusivo** quanto ao tamanho do público móvel; proposta de coleta: acrescentar a categoria `touch`/`desktop` (e largura em faixas) às props de eventos de sala, respeitando a regra "props só categorias e números" e o §3.2 da política de privacidade (Q-010). Tamanho relativo das tarefas: P (≤ 2 h), M (2–6 h), G (> 6 h), em [tasks.md](tasks.md); não há estimativa em horas com intervalo de confiança.

## Proposta e alternativas ao pedido

Três estratégias possíveis para a casca (decisão em ADR, Q-002):

1. **Adaptar a casca Win98 para toque** (recomendada): mantém a identidade e o código; a base móvel já existe. Custo: muitas mudanças pequenas.
2. **Layout móvel separado** (tela própria de jogador, sem janelas): melhor ergonomia, duplica interface e testes; entra na Fase 9.
3. **Só PWA + orientação paisagem**: barato, não resolve pinça, menu de token nem janelas fixas.

Recomendação: estratégia 1, em ondas (Onda 0 = FT6/T2.6, o mínimo para jogar). Ver [ADR](adr.md).

## Decisão e experimento

**Pendente.** Nenhuma resposta do cliente foi registrada. Experimento de validação proposto: rodar T-028 em dois aparelhos reais (Chrome/Android, Safari/iOS) e em 360×640 antes e depois da Onda 0, medindo tempo até o mapa visível e conclusão das tarefas "rolar dado" e "abrir documento".

## Bateria no navegador emulado (29/12/2026)

**Método e limites.** Chrome descartável (perfil novo), emulação 360×640 (dpr 3, mobile, toque) e 640×360, dev server local, conta de teste só no Postgres local. É emulação: toque real, teclado virtual, Safari/iOS, memória e desempenho de aparelho **não foram testados**. Gestos foram sintéticos (TouchEvent/PointerEvent): a seleção de token por toque sintético não registrou, então nada se afirma sobre ela. Rodar T-028 em aparelho real continua necessário.

**Confirmado**
- Viewport só `width=device-width, initial-scale=1`; sem `theme-color`, sem manifest; `pointer: coarse` verdadeiro, hover falso; `touch-action` do canvas `auto` (M-CANVAS, T-013).
- **M-OBS-1 (novo, P0):** o aviso de medição (344×191, ~30% da tela) cobre o botão Entrar do diálogo "Quem é você?" na sala, corta o título de `/turnoff`, sobrepõe o login e esconde o 6º ícone do desktop. Quem entra por link de convite precisa dispensá-lo antes de entrar. Tarefa: T-024 (posição/tamanho) e T-020.
- Um toque só seleciona o ícone; abrir exige duplo clique (AC-009, T-010).
- Janelas de pasta, dados e sala abrem maximizadas e cabem em 360 px; menu e barra de ferramentas cabem.
- Campo de nome da sala e e-mail do login têm foco automático (abre o teclado no Android) (T-020).
- Em 360 px o submenu "Programas" abre sobre o menu pai e esconde itens dele; cabe verticalmente (T-007/T-008).
- Menu de contexto do token abre por `contextmenu` (7 itens de 21 px de altura, abaixo de 40 px); pressão longa sintética sem `contextmenu` não abriu nada (T-009, T-015).
- Âncoras do Transformer: 9 px (T-015).
- Paisagem 640×360: o mapa fica com 571×157 px (barra de ferramentas ocupa 100 px); o menu Iniciar cabe (T-006/T-008).
- Janela "Resultado da Rolagem" abre maximizada e quase vazia, cobrindo o mapa (novo, T-019).
- Alvos pequenos: botões de janela 16×14, botões 80×23, links 20 px de altura, campos 38 px (T-004).
- Primeiro acesso: a Sala de Exemplo não foi criada na conta de teste porque o manifesto do Kit Inicial está vazio (`available: false`); não é falha mobile.

**Não confirmado / melhor que o previsto**
- M-SITE-4 (`/turnoff` estoura): texto cabe.
- Sem rolagem horizontal da página em `/`, `/about`, `/privacidade`, `/register`, `/turnoff`, `/esqueci-senha` (AC-035 passa nelas); fontes de campo ≥ 16 px (sem zoom automático do iOS).
- Rolador de Dados cabe em 360 px (dados ~58 px, botão Rolar largo).

**Não testado:** pinça/pan reais, arraste de token, SSE em segundo plano/offline, mapa de 4096 px, documentos/ImageViewer, muitas janelas na barra de tarefas, rotação com janelas abertas, teclado virtual.
