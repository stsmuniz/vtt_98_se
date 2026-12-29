<!-- onp-spec:documentation-contract=v1 -->

# TDD: mobile

> feature: mobile
> status: revisado

[PRD](prd.md) · [ADR](adr.md) · [Spec](spec.md) · [Tarefas](tasks.md) · [Pesquisa](research.md)

## 1. Identificação e responsáveis

Autor: Claude Code, a pedido do dono do produto. Responsável técnico: a definir. Data: 29/12/2026. Versão 0.1. Estado: rascunho, **sem revisão de ninguém**.

## 2. Contexto e sistema atual

App Nuxt 4 com área de trabalho Win98. Peças relevantes:
- `composables/useWindowManager.ts`: janelas, `MOBILE_BREAKPOINT = 768`, `isMobile`, `clampRect`, maximização automática (só para `maximizable`).
- `app/components/desktop/*` (Window, Taskbar, StartMenu, Icons) e `app/components/ui/*` (Menu, MenuBar, Popup, ListView, TitleBar).
- `app/layouts/desktop.vue`: atalhos globais, `body.desktop-mode { zoom: var(--ui-scale) }`, `position: fixed; inset: 0`.
- `app/components/editor/Stage.vue` (Konva), `composables/useDrawingTools.ts`, `useSceneDrawings.ts`; páginas `rooms/[code].vue` e `dashboard/scenes/[id].vue`.
- Sala em tempo real: SSE (`events.get.ts`) + Redis; o cliente reconecta só se o `EventSource` fechar.
- Site público: `layouts/website.vue` com filtro SVG `no-aa`; login em `LogonScreen.vue`.
Documentos anteriores: `docs/preparacao/FT6-...md` (T2.6), CLAUDE.md. Estado verificado por leitura de código (ver [pesquisa](research.md), ASM-004).

## 3. Problema e motivação

O app assume mouse e teclado (hover, clique duplo, botão direito, atalhos, alvos de 14–24 px). No celular isso bloqueia: zoom do mapa (sem pinça), menu do token, rodapé de diálogos fixos, teclado virtual sobre campos e volta do segundo plano. Custo de não agir: o jogador convidado por mensagem desiste ao primeiro contato (hipótese; sem dados, ver PRD).

## 4. Escopo e não objetivos

Escopo: as 28 tarefas e 35 critérios da [spec](spec.md). Não objetivos: app nativo, layout móvel separado, offline, edição completa de cenas em retrato, mudar fonte/grade de 16 px.

## 5. Solução e arquitetura

**Princípio:** nada muda no desktop com mouse; toda adaptação fica atrás de uma convenção única.

1. **Detecção (T-002).** `useCoarsePointer()` combina `matchMedia('(pointer: coarse)')` com a largura da área (`wm.isMobile`). Marca `body.desktop-mode.is-touch`/`is-mobile` e expõe refs reativas. Tokens CSS: `--bp-mobile: 768px`. CSS usa `.is-touch` ou `@media (pointer: coarse)`; JS usa o composable.
2. **Casca (T-003 a T-008, T-012).** Meta de viewport (`viewport-fit=cover`, `interactive-widget=resizes-content`), `100dvh`, `env(safe-area-inset-*)`, `overscroll-behavior: none`. `touch.css` (novo) com alvos ≥ 40 px só em toque; `--taskbar-h` 40 px em toque. Window manager: em toque/estreito toda janela não-diálogo maximiza, `clampRect` usa `min(minSize, área)`, diálogos fixos preenchem a área com corpo rolável, reencaixe ao girar. Popups com `max-height` e rolagem; submenu como acordeão quando estreito; `Popup` usa `visualViewport`.
3. **Gestos (T-009, T-010, T-013, T-014, T-018).** `useLongPress` emite um `contextmenu` sintético em ~500 ms (cancelado ao mover); em toque `click` abre ícones/itens. No `Stage.vue`: `touch-action: none` no contêiner Konva; pan e desenho em Pointer Events com `setPointerCapture`/`pointercancel`; mouse fantasma suprimido; `usePinchZoom` (novo) rastreia dois ponteiros, calcula razão e ponto médio e reutiliza a conta de zoom de `onWheel`. Estados: `idle → pan | drag-token | draw | pinch`; segundo dedo só vira pinça em campo vazio ou fora de arrasto de token; `pointercancel` volta a `idle` descartando a prévia.
4. **Sala (T-015, T-016, T-019, T-020, T-021).** Tamanhos em toque (âncoras ≥ 24 px, barras ≥ 28 px); `SelectionActionBar` (novo); `vtt98_nome` no `localStorage`; `visibilitychange`/`online`/vigia de 45 s refazem o stream e rebuscam o estado; salvar em `pagehide`. **Sem mudança de contrato de API/eventos.**
5. **Desempenho e site (T-022 a T-027).** `Konva.pixelRatio = min(dpr, 2)`, canvases de tintura reduzidos, zoom por rAF; woff2 + preload; `no-aa` desligado em toque (Q-005); imagens AVIF; manifest PWA; login com campos empilhados e detecção de webview.
Contratos: nenhum endpoint novo. Dados: só `localStorage` (`vtt98_nome`). Falhas: sem Redis o comportamento atual segue; um gesto cancelado sempre volta a `idle`.

## 6. Riscos e mitigação

| Risco | Evidência / hipótese | Probabilidade | Impacto | Mitigação | Responsável |
|---|---|---|---|---|---|
| Migrar o mapa para Pointer Events regride o mouse no desktop | `Stage.vue` usa mouse+touch hoje | Média | Alto | T-013 mantém testes de mouse; Playwright em modo desktop e toque | a definir |
| `zoom` da escala difere entre iOS Safari e Android Chrome | M-SHELL-10, M-CANVAS-12 (verificar) | Média | Médio | Escala 1 em toque (T-005); teste em aparelho (T-028) | a definir |
| Itens "verificar" não se confirmam | ASM-004 | Média | Baixo | T-028 reclassifica antes de investir | a definir |
| Arquivos compartilhados geram conflito entre tarefas | `Stage.vue`, `desktop.vue`, `rooms/[code].vue` | Alta | Médio | Ordem de [tasks.md](tasks.md); planejador agrupa por `Arquivos:` | a definir |
| Falta de test runner impede provar os ACs | CLAUDE.md; ASM-006 | Certa | Alto | T-001 (Q-001) | a definir |
| Webviews bloqueiam login social | M-SITE-29 | Alta | Médio | T-026 | a definir |
| Filtro `no-aa` pesa no iOS | M-SITE-24 | Média | Médio | T-023, medir antes/depois | a definir |

## 7. Plano de implementação

Ondas (detalhe e `Arquivos:` em [tasks.md](tasks.md)): **Onda 0** (mínimo para jogar, T2.6): T-001, T-002, T-003, T-006, T-013, T-014, T-015, T-018, T-019, T-020, T-021, T-028. **Onda 1:** T-004, T-005, T-016. **Onda 2:** T-007 a T-012. **Onda 3:** T-017. **Onda 4:** T-022, T-023, T-024. **Onda 5:** T-025, T-026, T-027. Ordem forçada por arquivos: T-002 → T-003 → T-004; T-013 → T-014 → T-015 → T-016 → T-017 → T-022 (todas em `Stage.vue`/páginas); T-009 antes de T-015; T-014 antes de T-018. Tarefas com `Arquivos:` disjuntos podem rodar em paralelo (por exemplo T-005, T-006, T-020, T-025). `rooms/[code].vue` é o gargalo: T-015, T-016, T-020, T-021 em sequência.

## 8. Segurança e privacidade

Autenticação, pagamento e permissões do servidor não mudam. Dados pessoais: `vtt98_nome` (apelido) só no `localStorage` do aparelho, nunca enviado fora do fluxo de entrada já existente. Se Q-010 resultar em registrar tipo de aparelho, só categorias (`touch`/`desktop`, faixa de largura), sem identificadores, com entrada no catálogo `lib/analyticsEvents.ts`, respeito a `measurementAllowed()` e linha no §3.2 da política. A detecção de webview usa o User-Agent no cliente e não guarda nada. O manifest não deve cachear `/api/**` nem `/rooms/**`. Abuso: a pressão longa e o `Apontar` mantêm os limites atuais do servidor (rate limit); T-017 limita o envio de pings no cliente.

## 9. Estratégia de testes

Mapa AC → teste (anotação `@spec:AC-xxx` no título), via T-001:
- Playwright com perfis 360×640, 640×360, 768×1024 e `hasTouch`: AC-001, 002, 003, 005, 006, 007, 008, 009, 010, 013 a 020, 022, 023, 024, 031, 033, 035. Gestos com `page.touchscreen` e eventos de ponteiro sintéticos.
- `node --test` para lógica pura: `usePinchZoom` (razão/ponto médio), `useLongPress` (limiar e cancelamento), política de escala (AC-004), `clampRect` com `min(minSize, área)`, vigia do stream com relógio simulado (AC-025, 026, 027).
- Estáticos: AC-030 (nenhum TTF no caminho do site), AC-032 (manifest válido), AC-034 (detecção de UA com tabela de agentes).
- **Não automatizáveis hoje:** AC-021 (tempo até o mapa em rede 4G: Playwright com throttling aproximado + medição em aparelho), AC-028 (quadros por segundo: aparelho real), AC-029 (fluidez de rolagem). O cumprimento é registrado como prova de medição em T-028 e **declarado** como "PROVA FRACA (medição manual)", não como PASS do test runner.
Regressão: suíte do desktop (mouse) rodando nos mesmos arquivos de teste com perfil sem toque.

## 10. Operação e observabilidade

Sinais: o stream da sala já tem heartbeat de 20 s; o vigia de 45 s é novo e só no cliente. Se Q-010 for aprovada, o catálogo ganha a categoria de aparelho nos eventos de sala. Logs sem segredos (nada de nomes, textos ou IPs em props). Alertas: nenhum novo; diagnóstico pelo admin Funil existente.

## 11. Reversão e recuperação

Cada onda é independente e condicionada a `is-touch`/`pointer: coarse`, então reverter uma onda é reverter o commit dela sem migração de dados. Gatilho: regressão no desktop detectada pela suíte ou aumento de erros de cliente na sala após o deploy (medir como na FT7). Dados: nenhum mudou (só `localStorage`). Prova de recuperação: suíte do desktop verde após o revert.

## 12. Métricas de sucesso

Produto: tempo até o mapa < 15 s (AC-021); tarefas "rolar dado" e "abrir documento" concluídas no celular (AC-023, 024). Técnicas: nenhuma página pública com rolagem horizontal em 360 px (AC-035); média ≥ 30 quadros/s no mapa de 4096 px no aparelho de referência (AC-028, meta a confirmar em Q-007). Linha de base: **não existe**; deve ser medida antes da Onda 0 (T-028). Limitações: amostra de dois aparelhos não dá significância estatística; é verificação de aceite, não experimento.

## 13. Glossário e domínios

- **Onda:** grupo de tarefas entregável em separado; Onda 0 = FT6/T2.6.
- **Toque/celular:** `pointer: coarse` ou área de trabalho menor que 768 px.
- **Pinça:** gesto de dois dedos que aproxima ou afasta.
- **Pressão longa:** dedo parado ~500 ms; faz o papel do botão direito.
- **Casca:** janelas, barra de tarefas, menu Iniciar e menus.
- **Joey:** assistente que mostra o resultado dos dados.
Domínios: casca do desktop, editor/sala, site/auth. Responsáveis: dono do produto.

## 14. Alternativas e decisões

Resumo no [ADR](adr.md): adaptar a casca (proposta), layout móvel separado, só PWA, manter. **Decisões pendentes:** Q-001 a Q-010 (principalmente Q-002 e Q-008).

## 15. Dependências e compatibilidade

Chrome Android e Safari iOS atuais, a partir de 360 px (ASM-001). Capacidades: Pointer Events (amplo), `interactive-widget` (Chrome Android 108+; ignorado no iOS, onde se usa `visualViewport`), `env(safe-area-inset-*)`, `dvh`, `zoom` (Safari antigo e Firefox Android < 126 com suporte parcial: por isso escala 1 em toque). Sem a capacidade, o comportamento atual continua. Dependência nova: Playwright (Q-001), só em desenvolvimento.

## 16. Performance e capacidade

Orçamento a definir em Q-007. Pontos medidos por leitura, não por execução: fundo de até 4096 px (~64 MB decodificado), canvases de tintura por token, recálculo de `tokenGroups` a cada passo de zoom, 5 camadas Konva (limite do Konva). Método de medição: DevTools Performance com CPU 4× e aparelho real, antes e depois (T-022, T-023, T-024). Nenhum resultado é afirmado aqui.

## 17. Migração e implantação

Sem migração de dados e sem mudança de banco. Implantação em ondas, cada uma atrás de condições de toque; sem flag nova (o desktop não muda). Validação: suíte + T-028 antes de ticar a tarefa no README.

## 18. Perguntas e suposições

Ver ASM-001 a ASM-007 e Q-001 a Q-010 na [spec](spec.md). **Q-008 interfere com decisão anterior** (Fase 9 em espera): a Onda 0 pode seguir como T2.6; as demais ondas aguardam resposta. Todas abertas, sem respostas registradas.

## 19. Marcos e acompanhamento

Marcos: (1) respostas a Q-001/Q-002/Q-007/Q-008; (2) T-001 pronto; (3) Onda 0 pronta e T-028 registrado no README; (4) ondas 1 a 5 conforme decisão. Estimativas só em tamanho relativo P/M/G, com incerteza alta porque nada foi testado em aparelho. Acompanhamento pela lista de tarefas nativa do harness.

## 20. Revisão e rastreabilidade

Revisores: nenhum ainda; decisões do cliente: nenhuma. Cadeia: PRD → ADR-mobile-001 → este TDD → [spec](spec.md) (US-001 a US-007, AC-001 a AC-035) → [tarefas](tasks.md) (T-001 a T-028) → testes `@spec:AC-xxx` (a criar em T-001). Pesquisa de origem: [research.md](research.md).

Estrutura baseada no [Technical Design Doc Creator, Tech Leads Club](https://github.com/tech-leads-club/agent-skills/blob/main/packages/skills-catalog/skills/%28creation%29/create-technical-design-doc/SKILL.md); texto e requisitos de rastreabilidade adaptados para este projeto.
