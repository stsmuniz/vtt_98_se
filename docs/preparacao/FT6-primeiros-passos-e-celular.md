# FT6 — Primeiros passos e jogador no celular

**Quando:** semanas 5 e 6 (04/01 a 17/01/2027) · **Esforço:** ≈ 6,5 h · **Portão:** B

**Objetivo:**
- o mestre novo sabe o que fazer depois de abrir a Sala de Exemplo;
- as pastas vazias dizem o próximo passo;
- o jogador que chega pelo celular consegue entrar e jogar.

**Pré-requisitos:**
- FT4 (tabela `user_onboarding` e Sala de Exemplo);
- FT5 (janela Convidar, que é um dos passos).

**Ordem:** T2.6 (a auditoria do celular revela o tamanho do problema, então vem primeiro) → T2.5 → T2.4.

---

## T2.6 Jogador no celular (P0, 3 h com limite de tempo)

**O que já existe e não precisa ser refeito:**
- nome único por sala com sufixo "(2)";
- limpeza de caracteres de controle;
- nome do mestre reservado e limite de 30 caracteres;
- aprovação com teto de pedidos;
- rate limit de `/join`;
- identidade lembrada **por sala** no localStorage;
- intervalo de 5 s entre rolagens de jogadores.

**O que falta:**
1. **Lembrar o último nome usado em qualquer sala** (`vtt98_nome`) e pré-preencher o campo nas salas novas, com um único botão "Entrar".
2. **Revisar o texto de espera** (`app/components/editor/RoomWaitingDialog.vue`): "Aguardando o mestre aprovar. Você pode fechar e voltar com o mesmo link."
3. **Auditoria em 360×640** (DevTools) e em aparelhos reais (Chrome no Android, Safari no iOS), com esta lista:
   - o diálogo de nome com o teclado virtual aberto (campo e botão visíveis);
   - **zoom no mapa:** hoje não há pinça (`Stage.vue` ignora toque com dois dedos), só os botões de `ZoomControl`. Decidir entre implementar a pinça no `Stage`/`useCanvasZoom` e deixar os botões grandes e visíveis;
   - pan com um dedo;
   - abertura de documento e zoom no visualizador;
   - rolador de dados (abaixo de 768 px as janelas abrem maximizadas) e o resultado do Joey;
   - barra de tarefas;
   - celular voltando do segundo plano: a stream SSE cai, e é preciso conferir se o jogador volta ao estado atual (ver T5.5);
   - mapas grandes (até 4096 px, T4.2) sem travar o navegador.
4. **Corrigir só o que impede jogar.** O resto vira lista para a "Fase 9 (VTT98CE)" do rework da interface, que continua em espera como decisão separada.

**Pronto quando:** um jogador novo, num celular, entrar numa sala sem senha e vir o mapa em menos de 15 s depois de abrir o link, e conseguir rolar um dado e abrir um documento. A lista de pendências do celular deve estar registrada no README.

## T2.5 Estados vazios nas pastas (P0, 1 h)

- No `ResourceExplorer` (`app/components/apps/explorer/ResourceExplorer.vue`), cada descritor de `app/desktop/resources.ts` ganha `emptyText` e ações para quando a pasta está vazia:
  - **Salas:** botões "Abrir a Sala de Exemplo" (ou "Restaurar a Sala de Exemplo", se ela foi excluída) e "Nova sala…", mais a linha "Uma sala é onde os jogadores entram pelo link. F1 explica tudo.";
  - **Cenas:** "Uma cena é um cenário com tokens arrumados. Crie a partir de um cenário.";
  - **Cenários, Tokens, Documentos:** uma linha sobre o que são, botão "Novo…" e a dica de que o Kit Inicial já trouxe exemplos com a tag `kit`.
- Textos curtos, no tom do Joey, sem jargão.

**Pronto quando:** cada pasta vazia disser o próximo passo e levar a ele com um clique.

## T2.4 Janela "Bem-vindo ao VTT 98 SE" (P0, 2,5 h)

**Referência visual:** a tela "Bem-vindo ao Windows 98" do Windows 98, com a lista de tópicos à esquerda, o painel à direita e a caixa "Mostrar esta tela ao iniciar".

- **Nova app:** `welcome`, em `app/desktop/apps.ts`, com o componente em `app/components/apps/WelcomeApp.vue`. Os passos ficam na lista da esquerda, com marca de concluído:
  1. Abrir a Sala de Exemplo
  2. Mover um token
  3. Rolar um dado
  4. Convidar jogadores (copiar o link)
  5. Salvar a sala
- Cada passo traz uma explicação curta e um botão que leva até ele (abrir a sala, abrir o rolador, abrir Convidar).
- **O progresso vem do servidor, não de cliques.** Uma função `markChecklist(userId, item)` em `server/utils/onboarding.ts` faz `update user_onboarding set state = jsonb_set(...)` apenas se o item ainda não estiver marcado, e grava `checklist_item_done`. Ela é chamada em:

  | Passo | Onde |
  | --- | --- |
  | abrir | `events.get.ts`, na mesma condição do `sample_room_opened` |
  | mover | `live.post.ts` (o dono publicou uma mudança) |
  | dado | `dice.post.ts` com o dono |
  | convidar | `/api/e`, ao processar `invite_link_copied` |
  | salvar | `rooms/[id]/index.put.ts` |

  Para não repetir updates em rotas frequentes como `live.post`, manter um cache em memória, por instância, dos itens já marcados.
- **Quando abre:**
  - sozinha nas primeiras visitas, enquanto "Mostrar esta tela ao iniciar" estiver marcada e faltarem passos;
  - também pelo menu Iniciar, num item "&Bem-vindo…" ao lado de Ajuda (`app/components/desktop/StartMenu.vue`, que é um menu definido como dados).
  - O estado da caixa fica em `user_onboarding.state`, o que faz valer em qualquer dispositivo.
- Fechar a janela não tem consequência nenhuma.
- **Ajuda:** acrescentar uma seção no capítulo 01 (introdução) do manual e mapear `app:welcome` em `HELP_TOPIC_BY_*`.

**Pronto quando:** uma conta nova completar os 5 passos e ver cada um marcado sem recarregar; a janela parar de abrir sozinha depois que a caixa for desmarcada; e esse estado valer em outro navegador.

---

## Ao concluir a FT6

- [ ] Marcar as tarefas no README e registrar lá as pendências do celular.
- [ ] Manual: capítulos 01 (Bem-vindo), 03 (pastas vazias) e 07 (entrada pelo celular).
