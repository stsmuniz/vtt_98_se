<!-- onp-spec:documentation-contract=v1 -->

# Tasks: Mobile

> feature: mobile

<!--
  Tamanho: P (<= 2 h) · M (2 a 6 h) · G (> 6 h). Sem estimativa em horas com intervalo.
  Onda 0 = mínimo para jogar (FT6/T2.6). Ondas 1..5 = melhorias (Fase 9, VTT98CE). Ver Q-008.
  Prioridade: P0 bloqueia jogar · P1 prejudica muito · P2 polimento.
  Achados M-SHELL/M-CANVAS/M-SITE: ver research.md.
-->

## T-001 — Infra de teste em tela móvel [concluida]

- Refs: AC-001, AC-005, AC-013
- Arquivos: package.json, test/helpers/browser.mjs, test/helpers/seed.mjs, test/mobile/telas.test.js, CLAUDE.md
- Notas: Onda 0 · P0 · M · depende de Q-001. Playwright com perfis 360×640, 640×360, 768×1024 e `hasTouch`; `node --test` para lógica pura. Não muda `npm run dev`/`build`. Cada `@spec:AC-xxx` entra no título do teste. Atualizar o aviso "não há test runner" do CLAUDE.md.

## T-002 — Detecção de toque/celular e convenção única [concluida]

- Refs: AC-001
- Arquivos: composables/useCoarsePointer.ts, app/assets/css/tokens.css, app/layouts/desktop.vue
- Notas: Onda 0 · P0 · P · Achado M-SITE-2. Composable com `matchMedia('(pointer: coarse)')` + largura da área (`wm.isMobile`); aplica `is-touch`/`is-mobile` na `body.desktop-mode`; `--bp-mobile: 768px` em tokens.css espelhando `MOBILE_BREAKPOINT`. Base de T-004, T-006, T-009, T-010.

## T-003 — Viewport, área segura e teclado virtual [concluida]

- Refs: AC-002
- Arquivos: nuxt.config.ts, app/layouts/desktop.vue, app/components/desktop/Taskbar.vue, app/assets/css/fonts.css
- Notas: Onda 0 · P0 · M · Achados M-SHELL-11/12, M-SITE-1/13. Meta `viewport-fit=cover, interactive-widget=resizes-content`; `theme-color`; `.desktop` com `100dvh`; taskbar com `env(safe-area-inset-bottom)` (altura = `--taskbar-h` + inset); `overscroll-behavior: none`, `touch-action: manipulation`, `text-size-adjust: 100%`; `visualViewport` para o teclado no iOS. Sequência após T-002 (mesmo `desktop.vue`). Q-003 define se há `user-scalable=no`.
- Entregue em 29/12/2026: meta viewport (`viewport-fit=cover`, `interactive-widget=resizes-content`), `theme-color`, `--taskbar-total` com a área segura, `overscroll-behavior`/`touch-action` na `body.desktop-mode`. **Não feito:** ajuste do teclado no iOS por `visualViewport` (verificar em aparelho na T-028).

## T-004 — Alvos de toque de pelo menos 40 px [pendente]

- Refs: AC-003
- Arquivos: app/assets/css/touch.css, app/components/ui/TitleBarButton.vue, app/components/ui/Menu.vue, app/components/ui/MenuBar.vue, app/components/ui/Checkbox.vue, app/components/Website/Lightbox.vue, app/layouts/website.vue
- Notas: Onda 1 · P1 · M · Achados M-SHELL-4, M-SITE-10. Bloco `@media (pointer: coarse)` em arquivo novo (registrar em `nuxt.config.ts` css; sequenciar com T-003). `--taskbar-h` sobe para 40 px em toque; botões da barra de título ganham área tocável expandida por `::after` sem mudar o desenho; Lightbox fechar 44 px; só valores inteiros de px (grade de 16 px). Q-004 fixa 40 ou 44.

## T-005 — Política de escala de interface no celular [pendente]

- Refs: AC-004
- Arquivos: lib/preferences.ts, app/components/apps/SettingsApp.vue, composables/usePreferences.ts
- Notas: Onda 1 · P1 · M · Achados M-SHELL-10, M-SITE-23, M-CANVAS-12. "Automática" vira 1 em toque/celular; opções 1,5 e 2 filtradas também pela largura (área ≥ 320 px); piso de 320 px na área. O cálculo hoje está em `desktop.vue` (linhas ~49-54); mover a regra para `lib/preferences.ts` evita conflito com T-002/T-003. A correção de `canvasPoint`/`dragBarTo` com o fator de zoom é feita em T-013.

## T-006 — Janelas cabem na tela pequena e ao girar [concluida]

- Refs: AC-005, AC-006
- Arquivos: composables/useWindowManager.ts, app/components/desktop/Window.vue, app/desktop/apps.ts
- Notas: Onda 0 · P0 · G · Achados M-SHELL-1/2/3/15, M-SITE-34/35. Em celular: forçar maximizar ou ajustar toda janela não-diálogo; `clampRect` usa `min(minSize, área)`; diálogos fixos preenchem a área com margem e corpo rolável; reencaixe por altura ao girar; sem alças nem arrasto quando maximizada; `isMobile` também por ponteiro de toque ou altura < ~500. Verificar em aparelho se `wm.focus` cancela a captura (M-SHELL-15).

## T-007 — Menus e popups em tela pequena [pendente]

- Refs: AC-007, AC-008
- Arquivos: app/components/ui/Popup.vue, app/components/ui/Menu.vue, app/components/ui/MenuBar.vue
- Notas: Onda 2 · P1 · G · Achados M-SHELL-7/9/13/14, M-SITE-15. `max-height` + rolagem nos popups; submenu como acordeão embaixo do pai quando estreito; desligar o atraso de 300 ms de `pointerenter` quando `pointerType !== 'mouse'`; barra de menus recolhida num botão "Menu" ou com rolagem horizontal; `Popup` usa `visualViewport`. Compartilha `Menu.vue`/`MenuBar.vue` com T-004: sequenciar.

## T-008 — Barra de tarefas, Iniciar e área de trabalho no celular [pendente]

- Refs: AC-007
- Arquivos: app/components/desktop/Taskbar.vue, app/components/desktop/StartMenu.vue, app/components/desktop/Icons.vue
- Notas: Onda 2 · P1 · M · Achados M-SHELL-9/12/17, M-SITE-33. Overflow horizontal ou lista de janelas na barra; banner do Iniciar oculto em tela estreita; Iniciar em largura total em tela estreita; ícones da área de trabalho com rolagem; conferir posição do Joey. Compartilha `Taskbar.vue` com T-003 e `Icons.vue` com T-010: sequenciar.

## T-009 — Pressão longa como botão direito [pendente]

- Refs: AC-010
- Arquivos: composables/useLongPress.ts, app/components/ui/ContextMenu.vue, app/components/ui/ListView.vue, app/components/apps/admin/AdminContentApp.vue
- Notas: Onda 2 · P1 · M · Achado M-SHELL-5. Composable que emite um `contextmenu` sintético em ~500 ms, cancelado ao mover além do limiar; usado em ListView e admin; a barra de tarefas (T-008) o importa; Konva (token/desenho) entra em T-015. Não depender do `contextmenu` nativo do iOS. `ListView.vue` também é de T-010: sequenciar.

## T-010 — Um toque abre; sem atraso de toque duplo [pendente]

- Refs: AC-009
- Arquivos: app/components/desktop/Icons.vue, app/components/ui/ListView.vue, app/components/DiceRoller.vue
- Notas: Onda 2 · P1 · M · Achados M-SHELL-6, M-SITE-14. Em toque, `click` abre ícone e item de pasta (no modo "escolher", toque seleciona e o botão confirma); `touch-action: manipulation`; rolagem de dados "reusar" sem `dblclick`. Lê `is-touch` de T-002.

## T-011 — Alternativas ao hover e ao `title` [pendente]

- Refs: AC-011
- Arquivos: app/components/ui/Tooltip.vue, app/components/ui/TitleBarButton.vue, app/components/editor/DrawingToolbox.vue
- Notas: Onda 2 · P2 · M · Achado M-SHELL-7. Dica por toque com auto-ocultar; rótulo visível quando faltar espaço; título da janela ativa visível quando a barra de tarefas esconde os nomes (≤ 480 px). Na toolbox, só o trecho de dicas (o resto é T-017).

## T-012 — Paridade de teclado, tela cheia e áudio no iOS [pendente]

- Refs: AC-012
- Arquivos: app/layouts/desktop.vue, composables/useDesktop.ts, app/components/desktop/StartMenu.vue, composables/useSystemSounds.ts
- Notas: Onda 2 · P1 · M · Achados M-SHELL-8/16. Auditar cada `shortcuts()` (salvar, renomear, excluir, F1, Alt+W) e garantir item de menu, botão ou entrada no Iniciar; "Tela cheia" para todos com detecção de suporte; "Alternar janelas" na barra; desbloqueio de áudio também em `click`/`touchend`. `desktop.vue` e `StartMenu.vue` são compartilhados: sequenciar.

## T-013 — Gestos base do mapa: toque, cancelamento e Pointer Events [concluida]

- Refs: AC-015, AC-016, AC-019
- Arquivos: app/components/editor/Stage.vue, composables/useDrawingTools.ts, composables/useSceneDrawings.ts
- Notas: Onda 0 · P0 · G · Achados M-CANVAS-02/03/05/12/13/14/17. `touch-action: none` no contêiner Konva e nos canvases; migrar pan e desenho para Pointer Events com `setPointerCapture` e `pointercancel`; `touchcancel` onde ficar toque; suprimir mouse fantasma; limiar de 8–10 px em toque e `dragDistance` nos tokens; corrigir `canvasPoint`/`dragBarTo` com o fator do `zoom`. Fundação de T-014, T-015, T-017 e T-022; nada nelas começa antes.
- Entregue em 29/12/2026: `touch-action: none` no contêiner do mapa, `touchcancel` em pan e desenho (`useDrawingTools.cancel`), dois dedos não iniciam pan/traço; testes com toques reais pelo CDP. **Desvio:** o pan e o desenho continuam em eventos de toque/mouse do Konva (sem migração completa para Pointer Events); a pinça usa Pointer Events. Fator do `zoom` da escala de interface em `canvasPoint`/`dragBarTo` **não** tratado (cai na T-005).

## T-014 — Pinça e pan de dois dedos [concluida]

- Refs: AC-013, AC-014
- Arquivos: composables/usePinchZoom.ts, app/components/editor/Stage.vue, app/components/editor/ZoomControl.vue
- Notas: Onda 0 · P0 · M · Achados M-CANVAS-01/04/06/22. Dois ponteiros: razão das distâncias e ponto médio reutilizam a conta de zoom do `onWheel`; emite `zoom` e `autoFit=false`; segundo dedo ignorado durante arrasto de token (vira pinça só em campo vazio); dois dedos sempre movem o mapa, descartando o traço. Helper compartilhado com T-018. Se a decisão do T2.6 for "botões grandes" em vez de pinça, esta tarefa cai para P1 e só o `ZoomControl` é ampliado.
- Entregue em 29/12/2026: `lib/pinch.ts` + `composables/usePinchZoom.ts` + integração em `Stage.vue`; pan de dois dedos e descarte do traço. `ZoomControl` não foi ampliado (T-004).

## T-015 — Tokens e menus ao toque [pendente]

- Refs: AC-011, AC-017, AC-018
- Arquivos: app/components/editor/Stage.vue, app/components/editor/StageDrawings.vue, app/pages/rooms/[code].vue, app/pages/dashboard/scenes/[id].vue
- Notas: Onda 0 · P0 · G · Achados M-CANVAS-07/08/09/10/11. Com `(pointer: coarse)`: `anchorSize` ≥ 24, `rotateAnchorOffset` ~40, alça de escala com área de 40 px, barras ≥ 28 px com −/+ visíveis quando selecionado, selos de 22 px; pressão longa (usa `useLongPress`) em token e desenho emitindo o mesmo `context`, coordenadas de `touches[0]`/`changedTouches[0]` divididas pelo zoom e menu preso à tela; `@dbltap` junto de `@dblclick`; dica do selo por toque. Depende de T-013 e T-009; compartilha `rooms/[code].vue` com T-016, T-020 e T-021.
- Parcial em 29/12/2026: âncoras de 24 px e `rotateAnchorOffset` 40 (token e desenhos), pressão longa (`composables/useLongPress.ts`) abrindo o menu do token, `@dbltap` abrindo documento. **Falta:** barras de atributo ≥ 28 px com −/+ visíveis, selos de status por toque, alça de escala da cena de 40 px, pressão longa em desenhos. AC-017 e AC-018 seguem sem prova (também dependem de T-016).

## T-016 — Barra de ações da seleção [pendente]

- Refs: AC-018
- Arquivos: app/components/editor/SelectionActionBar.vue, app/pages/rooms/[code].vue, app/pages/dashboard/scenes/[id].vue
- Notas: Onda 1 · P1 · M · Achado M-CANVAS-19. Em toque, barra com Excluir, Virar, Girar, Configurar e "Mais ações" (abre o mesmo menu); "Selecionar"/sair da ferramenta sempre visível. Sequência após T-015 (mesmas páginas).

## T-017 — Ferramentas de desenho em 360 px [pendente]

- Refs: AC-019, AC-020
- Arquivos: app/components/editor/DrawingToolbox.vue, composables/useSceneDrawings.ts, composables/useDrawingTools.ts
- Notas: Onda 3 · P1 · G · Achados M-CANVAS-15/16/17/18/20. Toolbox como barra horizontal rolável ou painel recolhível, botões ≥ 40 px, amostras maiores; interruptores "Cor secundária" e "Proporcional"; texto com botão OK/Cancelar, sem `fit()` enquanto edita, `@pointerdown.prevent` no lugar de `@mousedown.prevent`; "Apontar" com limitação de envios. Depois de T-013 (mesmos arquivos).

## T-018 — Visualizador de imagem com pinça [concluida]

- Refs: AC-024
- Arquivos: app/components/apps/ImageViewerApp.vue
- Notas: Onda 0 · P0 · P · Achado M-CANVAS-23. Rastrear dois ponteiros num `Map` e reusar `usePinchZoom` (criado em T-014); duplo toque alterna ajuste. Depois de T-014.

## T-019 — Rolador de dados e janelas da sala no toque [concluida]

- Refs: AC-023
- Arquivos: app/components/DiceRoller.vue, app/components/editor/JoeyPopup.vue
- Notas: Onda 0 · P0 · M · Achados M-CANVAS-21, M-SHELL-17. Controles do rolador ≥ 40 px em toque (hoje 2 rem); resultado e Joey legíveis em 360×640; Joey sem cobrir a barra; acesso rápido ao rolador sem esconder o mapa. `DiceRoller.vue` também é de T-010: sequenciar.

## T-020 — Entrada na sala pelo celular (T2.6) [concluida]

- Refs: AC-021, AC-022
- Arquivos: app/components/editor/RoomNameDialog.vue, app/components/editor/RoomPasswordDialog.vue, app/components/editor/RoomWaitingDialog.vue, app/components/ui/TextField.vue, app/pages/rooms/[code].vue
- Notas: Onda 0 · P0 · M · Achados M-SITE-9/12/13. Lembrar o último nome usado em qualquer sala (`vtt98_nome`, só neste aparelho, com `try/catch`) e pré-preencher, um botão "Entrar"; texto de espera revisado; `autofocus` desligado em toque (`TextField`); `scrollIntoView` do campo; diálogo sem segunda moldura quando `isMobile`. A medição do tempo até o mapa (15 s) fica em T-028. O nome fica só no `localStorage` do aparelho (nada novo no servidor), então a política de privacidade não muda; se isso mudar, rever o §3.

## T-021 — Resiliência do stream e salvamento ao sair [concluida]

- Refs: AC-025, AC-026, AC-027
- Arquivos: app/pages/rooms/[code].vue, app/pages/dashboard/scenes/[id].vue
- Notas: Onda 0 · P0 · M · Achados M-CANVAS-24/25. `visibilitychange` visível e `online`: refazer o stream se não estiver aberto e buscar o estado atual; vigia de 45 s sem mensagem (inclui `ping`); "Reconectando…" na barra de status da sala (`UiStatusBar` em `rooms/[code].vue`); salvar pendências em `visibilitychange` oculto/`pagehide`. Sem mudança no servidor; a reposição de eventos perdidos (`Last-Event-ID`) fica como melhoria sem tarefa nesta rodada.
- Entregue em 29/12/2026: vigia de 45 s, `visibilitychange`, `online`/`offline` e "Reconectando…" na barra de status. **Não feito:** salvar pendências em `pagehide`/`visibilitychange` (mudaria a semântica do Salvar do mestre; decisão de produto pendente).

## T-022 — Desempenho do mapa [pendente]

- Refs: AC-028
- Arquivos: app/components/editor/Stage.vue, composables/useImageDownscale.ts, composables/useCanvasZoom.ts
- Notas: Onda 4 · P1 · G · Achados M-CANVAS-26/27. `Konva.pixelRatio = min(dpr, 2)` em toque; canvases de tintura/cinza no tamanho exibido (≤ 256 px); zoom sem recalcular `tokenGroups` por passo (rAF); `listening:false`/`perfectDrawEnabled:false` em formas estáticas; fundo reduzido para ~2048 em toque; `dvh`/`visualViewport` na área. Medir antes e depois (Q-007). Depois de T-013, T-014 e T-015 (mesmo `Stage.vue`).

## T-023 — Filtro sem serrilhado e fontes [pendente]

- Refs: AC-029, AC-030
- Arquivos: app/assets/css/fonts.css, app/app.vue, app/layouts/website.vue, public/fonts, nuxt.config.ts
- Notas: Onda 4 · P1 · M · Achados M-SITE-24/25. `.no-aa{filter:none}` em toque/estreito (depende de Q-005) e, se mantido, só em textos curtos; converter Pixel Operator e Liberation Sans para `woff2` (subset latino); `preload` da fonte principal; `size-adjust` no fallback. Medir antes e depois com CPU 4× no DevTools. Fontes têm licença (CC0/OFL): manter as licenças em `public/fonts`.

## T-024 — Imagens, carregamento e aviso de medição [pendente]

- Refs: AC-031
- Arquivos: app/components/Website/Lightbox.vue, app/layouts/desktop.vue, app/components/MeasurementNotice.vue, app/pages/index.vue, public/assets
- Notas: Onda 4 · P1 · M · Achados M-SITE-6/16/19/26/27/28. Ampliada em AVIF/WebP (`<picture>`, `loading="lazy"`, `decoding="async"`); papel de parede só em tela grande (`image-set`/media query) ou versão < 100 KB; `spa-loading-template`; logo com `width`/`height`; GIF do Dicey em formato animado leve; aviso de medição embaixo, largura total, sem subir 36 px no site; registrar o tamanho gzip do bundle inicial (`npx nuxi analyze`). `desktop.vue` é compartilhado: sequenciar.

## T-025 — PWA instalável [pendente]

- Refs: AC-032
- Arquivos: public/manifest.webmanifest, public/favicons, nuxt.config.ts
- Notas: Onda 5 · P2 · M · Achados M-SITE-20/21. Manifest (`start_url:/dashboard`, `display:standalone`, `orientation:any`, ícones 192/512 e maskable, cor `#008080`); `apple-touch-icon`, `apple-mobile-web-app-*`; corrigir o `type` do favicon (é PNG). Sem service worker (ASM-003) até Q-006. Os ícones precisam de arte própria: arquivos novos a gerar a partir de `assets/logos`.

## T-026 — Login no celular e navegadores embutidos [pendente]

- Refs: AC-033, AC-034
- Arquivos: app/components/auth/LogonScreen.vue, app/components/auth/SocialButtons.vue, app/components/ui/TextField.vue, app/pages/login.vue, app/pages/register.vue, lib/socialProviders.ts
- Notas: Onda 5 · P1 · M · Achados M-SITE-8/11/29/30/31/32. Rótulos empilhados em ≤ 420 px; `inputmode`/`autocapitalize`/`autocorrect`/`spellcheck`/`enterkeyhint` repassados pelo `TextField` (`v-bind="$attrs"`); botões empilhados; detectar webview (UA: `FBAN|FBAV|Instagram|Line|TikTok|Twitter|; wv`) e desabilitar Google/Facebook com aviso; mensagem para `disallowed_useragent`; banner "Abrir no navegador" no link de sala. Compartilha `TextField.vue` com T-020: sequenciar.

## T-027 — Páginas públicas em 360 px [pendente]

- Refs: AC-035
- Arquivos: app/error.vue, app/pages/turnoff.vue, app/pages/index.vue, app/pages/privacidade.vue, app/components/Website/Lightbox.vue, app/layouts/website.vue
- Notas: Onda 5 · P2 · M · Achados M-SITE-3/4/5/7/17/22. `error.vue` com `dvh`; `turnoff` com fonte que cabe (é vetorial: a regra de 16 px não vale) e dica "Toque ou pressione qualquer tecla"; Dicey em coluna; `th` com quebra; captura ampliada rolável em toque; aviso opcional para retrato < 480 px em sala. Teste automático de rolagem horizontal em 360 px. `index.vue` e `Lightbox.vue` são também de T-024: sequenciar.

## T-028 — Auditoria em aparelho e pendências no README [pendente]

- Refs: AC-021, AC-025, AC-028
- Arquivos: docs/preparacao/README.md, docs/preparacao/FT6-primeiros-passos-e-celular.md
- Notas: Onda 0 · P0 · P. Rodar em 360×640 e em dois aparelhos reais (Chrome/Android, Safari/iOS) a lista do T2.6: diálogo de nome com teclado, pinça, pan, documento, rolador, barra de tarefas, volta do segundo plano e mapa de 4096 px; medir tempo até o mapa. Preencher "Pendências do celular (T2.6)" no README com o que não bloqueia, em lista para a Fase 9, e marcar T2.6 só se o "Pronto quando" valer. O CLAUDE.md manda ticar a tarefa e atualizar o manual (`content/manual`: salas, dados, atalhos) quando o comportamento mudar. Última tarefa da Onda 0.

## Documentos relacionados

[PRD](prd.md) · [ADR](adr.md) · [TDD](design.md) · [Spec](spec.md) · [Pesquisa](research.md)

## T-029 — Aviso de medição compacto [concluida]

- Refs: AC-036
- Arquivos: app/components/MeasurementNotice.vue, app/app.vue, app/utils/measurement.ts
- Notas: Onda 0 · P0 · P · Achado M-OBS-1 (bateria no navegador emulado, 29/12/2026). Hoje cobre ~30% da tela e o botão "Entrar" da sala. Virar faixa compacta fixa no rodapé, acima da barra de tarefas (`--taskbar-h` + inset), sem modal; botões ≥ 40 px em toque; o texto e a lógica de opt-out (`measurementAllowed()`, `vtt98_medicao`) não mudam; a faixa não bloqueia ponteiro fora de si. Depende de T-002 (classe `is-touch`) apenas para o tamanho dos botões.
