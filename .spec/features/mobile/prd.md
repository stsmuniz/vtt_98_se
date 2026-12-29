<!-- onp-spec:documentation-contract=v1 -->

# PRD: mobile

> feature: mobile
> status: revisado

[ADR](adr.md) · [TDD](design.md) · [Spec](spec.md) · [Tarefas](tasks.md) · [Pesquisa](research.md)

## Pedido original do cliente

> analise o projeto no estado atual, levante mudanças necessárias para melhorar o uso no mobile, liste e esquadrinhe o que precisa ser alterado para que cada uma dessas mudanças possa ser desenvolvida.

Origem: pedido do dono do produto na sessão de 29/12/2026. O pedido é de **levantamento e detalhamento**, não de implementação.

## Problema, público e contexto

**Palavras do cliente:** melhorar o uso no mobile.

**Interpretação da equipe (a validar):** o convite de uma sala chega por mensagem de celular, então o primeiro contato de muitos jogadores é num telefone. Hoje o app foi feito para mouse e teclado: o jogador não consegue dar zoom no mapa com os dedos, não alcança o menu de um token e vê janelas e diálogos com o rodapé fora da tela. Públicos: (1) **jogador** que entra pelo link, sem conta; (2) **mestre** que quer ajustar a sala num tablet ou celular; (3) **visitante do site** que abre uma página ou faz login pelo celular.

## Resultados desejados e métricas

| Resultado | Linha de base | Meta | Fonte |
|---|---|---|---|
| Jogador novo entra e vê o mapa pelo celular | Não medida | Menos de 15 s depois de abrir o link (critério do FT6/T2.6, AC-021) | Teste em 360×640 e em aparelho real |
| Jogador rola um dado e abre um documento pelo celular | Não medida; hoje o menu do token é inalcançável | Conclui as duas tarefas sem teclado nem mouse (AC-023, AC-024, AC-018) | Teste de tarefa |
| Mapa de 4096 px sem travar | Sem medida | A definir com o aparelho de referência (Q-007; AC-028) | Medição em aparelho |

**Lacuna:** não há dados de uso por tipo de aparelho; o catálogo de eventos não os registra. Proposta de coleta em Q-010. Nenhuma meta de adoção é inventada aqui.

## Requisitos e prioridades

| Requisito | Palavras do cliente / origem | Prioridade | Critérios na spec |
|---|---|---|---|
| Jogar na sala pelo celular (entrar, ver, rolar, abrir documento) | "melhorar o uso no mobile" / FT6 T2.6 | P0 · Onda 0 | AC-021 a AC-027 |
| Mapa e tokens com os dedos | idem | P0 · Onda 0 | AC-013 a AC-019 |
| Janelas e menus cabem na tela | idem | P0/P1 · Ondas 0 e 2 | AC-005 a AC-008 |
| Base de toque (tela, alvos, escala) | idem | P0/P1 · Ondas 0 e 1 | AC-001 a AC-004 |
| Equivalentes de toque a mouse/teclado | idem | P1 · Onda 2 | AC-009 a AC-012 |
| Desenho e ferramentas no celular | idem | P1 · Onda 3 | AC-020 |
| Desempenho em celular e rede móvel | idem | P1 · Onda 4 | AC-028 a AC-031 |
| Instalar, login e páginas públicas | idem | P1/P2 · Onda 5 | AC-032 a AC-035 |

## Escopo e exclusões

Entregas propostas: as 28 tarefas de [tasks.md](tasks.md), em seis ondas. Exclusões: ver "Fora de escopo" na [spec](spec.md) (app nativo, layout móvel separado, offline, edição completa de cenas em retrato, mudança de fonte ou da grade de 16 px). A pesquisa propõe adaptar a casca Win98 para toque; **uma alternativa proposta não altera o pedido sem decisão do cliente** (Q-002, Q-008).

## Regras de produto e domínios

- **Identidade Win98 e a regra da grade de 16 px** (CLAUDE.md): só se muda layout, não o tamanho da fonte.
- **Plano de preparação** (`docs/preparacao/FT6-primeiros-passos-e-celular.md`, T2.6): "Corrigir só o que impede jogar. O resto vira lista para a Fase 9 (VTT98CE), que continua em espera como decisão separada". Esta feature **toca essa decisão**: a Onda 0 corresponde ao T2.6; as ondas 1 a 5 só entram com resposta explícita à Q-008.
- **Medição** (`lia-medicao.md`, §3.2 da privacidade): qualquer evento novo exige entrada no catálogo e linha na política (Q-010).
- **Domínios afetados:** casca do desktop, editor/sala (Konva), site público e login, servidor não muda (exceto, talvez, eventos de medição).
- **Constituição:** P-001 (prova executável) vale; o repositório não tem test runner (Q-001).

## Dependências, riscos e suposições

- Dependências: FT4 (Sala de Exemplo, para testar com sala real), FT5 (Convidar); Playwright (Q-001); aparelhos reais.
- Riscos: itens "verificar" não confirmados em aparelho (ASM-004); a migração para Pointer Events no `Stage.vue` pode regredir o desktop; `zoom` no Safari. Ver TDD §6.
- Suposições e perguntas: ASM-001 a ASM-007 e Q-001 a Q-010 na [spec](spec.md).

## Validação com o cliente

**Pendente.** Nenhuma pergunta foi respondida; nenhuma decisão é registrada neste documento. As perguntas que exigem resposta antes da Onda 0: Q-001, Q-002, Q-003, Q-007 e **Q-008** (interfere com decisão anterior).
