<!-- onp-spec:documentation-contract=v1 -->

# ADR: mobile

> feature: mobile
> status: revisado

[PRD](prd.md) · [TDD](design.md) · [Spec](spec.md) · [Tarefas](tasks.md) · [Pesquisa](research.md)

## Identificação e contexto

**ADR-mobile-001 (aceita em 29/12/2026).** Data: 29/12/2026. Domínio: casca do desktop, editor/sala, site público. Requisitos: US-001 a US-007 da [spec](spec.md). Pergunta: como tornar o VTT 98 SE utilizável em telas de toque sem perder a identidade Win98?

## Restrições e regras anteriores

Continuam válidas e **não são alteradas** por esta proposta:
- A interface é uma área de trabalho Win98 com janelas, barra de tarefas e menu Iniciar (CLAUDE.md; rework da UI).
- Fontes vetoriais e pixel só nos tamanhos da grade de 16 px; nada de `px`/`rem` livre em fonte.
- Tempo real por SSE + Redis, sem WebSocket (Vercel); a sala é pública, sem conta (CLAUDE.md).
- Plano de preparação: T2.6 corrige "só o que impede jogar"; a Fase 9 (VTT98CE) segue em espera **até decisão separada**. A Onda 0 respeita isso; as ondas 1–5 só avançam com a resposta à Q-008.

## Alternativas consideradas

| Alternativa | Benefício | Custo / limitação | Reversibilidade |
|---|---|---|---|
| **A. Adaptar a casca Win98 para toque, em ondas** (proposta) | Mantém identidade e código; a base móvel já existe (janelas maximizam, Pointer Events na moldura) | Muitas mudanças pequenas em arquivos compartilhados; risco de regressão no desktop | Alta: cada onda é independente e atrás de `is-touch` |
| B. Layout móvel separado (tela de jogador sem janelas) | Melhor ergonomia | Duplica interface, testes e manutenção; contradiz a identidade | Média |
| C. Só PWA + dica de paisagem | Barato | Não resolve pinça, menu do token nem janelas fixas | Alta |
| D. Manter o estado atual | Zero custo | Jogador de celular não consegue jogar direito | — |

Evidência: [research.md](research.md); nada foi testado em aparelho (ASM-004).

## Decisão e justificativa

**Proposta:** A, em ondas, com a Onda 0 como T2.6. Justificativa: é o único caminho que resolve os bloqueadores (pinça, menu do token, janelas fixas) sem criar uma segunda interface. **Isto é uma proposta; depende da resposta do cliente às Q-002 e Q-008.** Dentro de A, decisões técnicas propostas (cada uma reversível):
1. Detecção por `(pointer: coarse)` + largura da área, uma única convenção (`is-touch`/`is-mobile`) em vez de `@media` soltas.
2. Pointer Events para os gestos do mapa, com `setPointerCapture` e `pointercancel` (como a moldura de janelas já faz).
3. Pressão longa por composable próprio (`useLongPress`), não pelo `contextmenu` nativo do iOS.
4. Zoom de página **não** bloqueado (`user-scalable=no` fica fora); gestos do mapa por `touch-action: none` (Q-003).
5. Sem service worker (ASM-003).

## Consequências e riscos

Ganhos: jogador de celular consegue jogar; base reutilizável para a Fase 9. Perdas/custos: mais código condicional em `Stage.vue` e `useWindowManager.ts`; testes novos (Playwright). Riscos e mitigações: TDD §6.

## Validade, revisão e substituição

Rever se: a Q-002 escolher outra estratégia; os testes em aparelho (T-028) contradisserem a pesquisa; o Safari não suportar o `zoom` da escala. Nenhuma decisão anterior é substituída; se a Q-008 resultar em antecipar a Fase 9, registrar o ADR que altera a decisão do plano de preparação.

## Respostas e aprovação

Respostas do cliente em 29/12/2026 (ferramenta de perguntas da sessão): **Q-008** "Só Onda 0 (Recomendado)" (ondas 1–5 seguem como Fase 9 em espera, sem tocar a decisão anterior); **Q-001** "node --test + Playwright (Recomendado)"; **Q-002** "Adaptar a casca para toque (Recomendado)"; **Q-004** "40 px (Recomendado)"; **Q-003** "Liberado fora do mapa (Recomendado)"; aviso de medição "Faixa compacta no rodapé, não bloqueante (Recomendado)" (vira AC-036/T-029); **Q-007** "360×640 Android + 390×844 iPhone (Recomendado)". Q-005, Q-006, Q-009 e Q-010 adiadas (fora da Onda 0).
