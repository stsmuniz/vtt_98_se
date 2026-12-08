# FT4 — Primeira experiência: Kit Inicial e Sala de Exemplo

**Quando:** semana 3 (21/12 a 27/12/2026, semana do Natal) · **Esforço:** ≈ 5,5 h de código + 1 h de teste de aceitação · **Portão:** A (margem até 03/01/2027)

**Objetivo:** quem se cadastra encontra uma mesa pronta e chega a uma ação com resultado visível (mover um token, rolar um dado) em menos de 2 minutos, sem tutorial obrigatório.

Hoje, depois do cadastro, a pessoa vê uma área de trabalho com pastas vazias. Para jogar, teria de enviar um cenário, criar uma cena, enviar tokens e criar uma sala, nessa ordem.

**Pré-requisitos:**
- FT2, que fornece os eventos;
- FT3 (T4.2), que define o padrão WebP dos arquivos;
- **a arte do Kit Inicial**, uma trilha sem código do Plano de Ação. Comece a produzi-la na semana 1.

**Ordem:** T2.1 → T2.2 → T2.3 → teste de aceitação do Portão A.

---

## T2.1 Kit Inicial estático e créditos (P0, 1,5 h)

**Por que estático:** arquivos em `public/kit/` são servidos pela CDN a partir do deploy. Com isso:
- não usam o Blob (nem armazenamento nem operações) e não entram na cota de ninguém;
- não são apagados pela limpeza de conta, porque `isOwnBlobUrl` só considera `*.blob.vercel-storage.com`;
- a CSP já aceita (`img-src 'self'`).

**O que fazer:**
- **Arquivos:** `public/kit/mapas/*.webp` (lado maior ≤ 4096 px), `public/kit/tokens/*.webp` (256 a 500 px) e `public/kit/documentos/<id>-thumb.webp` (500 px) + `<id>-full.webp` (≤ 2048 px), todos já otimizados.
- **Manifesto** em `lib/starterKit.ts`:
  ```ts
  export interface KitItem {
    id: string                       // estável: 'token-investigadora-1'
    kind: 'scenario' | 'token' | 'document'
    name: string
    file: string                     // '/kit/tokens/investigadora-1.webp'
    width: number; height: number
    fullFile?: string; fullWidth?: number; fullHeight?: number   // documentos
    tags: string[]                   // sempre inclui 'kit'
    attributes?: { name: string, value: string }[]               // tokens
    license: 'CC0-1.0' | 'CC-BY-3.0' | 'CC-BY-4.0' | 'proprio'   // 3.0: game-icons.net
    sources?: KitSource[]            // material de terceiros usado na composição (tiles, foto, textura)
    author: string
    sourceUrl?: string
  }
  ```
- **URLs aceitas:** incluir `'/kit/'` em `LEGACY_PREFIXES` (`server/utils/imageUrls.ts`), para que cenas e salas aceitem essas imagens.
- **Créditos:** gerar uma seção "Kit Inicial" a partir do manifesto na página `about` (`app/pages/about.vue` já tem "Créditos"), listando nome, autor, licença e link.
- **Conferência:** script `scripts/check-kit.mjs` que confere, com o sharp, se cada arquivo do manifesto existe e tem a largura e a altura declaradas.

**Regras de licença:**
- só entra o que tiver licença registrada;
- prefira arte própria (pixel art no estilo Windows 98) ou CC0; CC BY exige crédito, que a seção acima resolve;
- nada de licença "não comercial";
- nada de arte oficial de Ordem Paranormal, Tormenta20, D&D ou outras marcas;
- **o repositório é público**, então os arquivos do kit ficam baixáveis no GitHub e a licença precisa permitir redistribuição.

**Conteúdo mínimo:**
- 3 mapas: "Corredor do prédio abandonado", "Sala de investigação" e "Rua à noite";
- 10 a 12 tokens: investigadores e silhuetas genéricas de criaturas;
- 3 documentos: uma carta, uma foto antiga e um relatório;
- **1 documento "Bem-vindo, mestre"**, uma imagem curta que explica o que cada janela faz. Ele substitui a "nota do mestre" da v1, que não existe como recurso no app.

**Pronto quando:** o manifesto tiver pelo menos 10 tokens, 3 mapas e 4 documentos com licença, `check-kit` passar e a seção de créditos listar todos.

## T2.2 Sala de Exemplo: modelo e clonagem (P0, 3 h)

**Como o modelo nasce** (você monta visualmente, o código só copia):
1. `node --env-file=.env scripts/import-kit.mjs <email>` copia os itens do manifesto para a **sua** biblioteca, como linhas de `tokens`, `scenarios` e `documents` com URLs `/kit/...` (um item que a conta já tem é pulado; rodar de novo só copia os novos).
2. Você monta as 3 cenas no editor, posiciona os tokens e os documentos (incluindo o "Bem-vindo, mestre"), desenha o que quiser e define a iniciativa (4 entradas) numa sala sua.
3. O script `scripts/export-sample-room.mjs <roomId> [sceneId ...]` lê a sala e as cenas (pelo `DATABASE_URL`, ou pelo Supabase com `DATABASE_URL=` vazio), troca cada URL `/kit/...` pelo `id` do item do kit e grava `server/assets/sample-room.json`.
   - Sem `sceneId`s, exporta a cena ativa da sala mais as outras cenas do dono que usam um cenário do kit.
   - A sala de exemplo nasce da **cena** ativa (via `buildRoomSnapshotFromScene`), não do estado salvo da sala: salve na cena o que deve aparecer. Da sala vêm o nome, as tags, as configurações e a iniciativa.
   - **Ele falha** se encontrar qualquer imagem que não seja do kit, ou uma entrada de iniciativa cujo token não esteja salvo na cena ativa.
   - `version` sobe a cada exportação.

**Formato do modelo** (`server/assets/sample-room.json`, versionado no git):
```jsonc
{
  "version": 1,
  "room": { "name": "Sala de Exemplo", "tags": [], "settings": { "requireApproval": false } },
  "scenarios": ["mapa-corredor", "mapa-investigacao", "mapa-rua"],
  "tokens": ["token-investigadora-1", "..."],
  "documents": ["doc-carta", "doc-foto", "doc-relatorio", "doc-bem-vindo"],
  "scenes": [
    { "name": "Corredor do prédio abandonado", "scenario": "mapa-corredor",
      "width": 1920, "height": 1080, "tags": [], "startingPosition": null,
      "tokens": [ { "kit": "token-investigadora-1", "id": 1734000000000, "x": 100, "y": 200, "...": "demais campos de SceneToken, sem tokenId/documentId/image/fullImage" } ],
      "drawings": [] }
  ],
  "activeScene": 0,
  // tokenId = `id` do token NA CENA ativa (não o id da biblioteca): ele é copiado sem mudar
  "initiative": [ { "name": "Investigadora", "tokenId": 1734000000000, "value": "18" } ]
}
```

**Clonagem** em `server/utils/sampleRoom.ts`, com `cloneSampleRoom(userId, tx?)` em `useDrizzle().transaction(...)` (ou dentro da transação `tx` de quem chama, como a T2.3). O modelo é lido de `useStorage('assets:server')` e conferido contra o manifesto uma vez por instância; se faltar ou não bater, a clonagem responde 503:
1. Insere na biblioteca do usuário as linhas de `scenarios`, `tokens` e `documents`, com as URLs `/kit/...`, a tag `kit` e o nome sem "(Cópia)".
2. Insere as 3 `scenes`, remapeando `scenarioId`, `tokenId` e `documentId` (de `kit` para os IDs recém-criados) e preenchendo `image`/`fullImage` com as URLs do kit.
3. Insere a sala:
   - `code` gerado por `generateRoomCode()` (`server/utils/api.ts`);
   - `sceneId` da cena ativa e `snapshot` montado por `buildRoomSnapshotFromScene` (o mesmo usado em `rooms/index.post.ts`);
   - `initiative` copiada (os ids de token na cena não mudam), sem senha.
4. Devolve `{ roomId, code, version }`. Não registra eventos: isso fica com quem chama (T2.3).

**Efeitos:**
- **Zero operação de Blob e zero uso de cota.** Os itens aparecem nas pastas do usuário com a tag `kit`, e ele pode usá-los, editá-los ou excluí-los. Excluir uma linha nunca afeta o arquivo nem outros usuários (T4.6a ignora `/kit/`).
- **Versão nova do modelo:** basta editar e exportar de novo. Só as cópias novas saem na versão nova; as antigas não são tocadas.

**Pronto quando:**
- 20 clonagens seguidas não mudam nenhum contador do Blob;
- cada cópia abre completa em menos de 3 s, com as 3 cenas disponíveis em Inserir > Cena…;
- excluir um token do kit de um usuário não afeta outro usuário.

## T2.3 Gatilho, idempotência e restauração (P0, 1 h)

**Tabela nova**, numa migração própria, com `schema.cjs` em sincronia:
```ts
export const userOnboardingTable = pgTable('user_onboarding', {
    userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
    sampleRoomId: integer('sample_room_id').references(() => roomsTable.id, { onDelete: 'set null' }),
    sampleRoomVersion: integer('sample_room_version'),
    sampleCreatedAt: timestamp('sample_created_at', { mode: 'date', withTimezone: true }),
    /** Checklist da janela Bem-vindo (FT6) e, no futuro, o tour. */
    state: jsonb('state').$type<OnboardingState>().notNull().default({}),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true }).defaultNow().notNull(),
}).enableRLS()
```

**Rotas:**
- `GET /api/v1/onboarding` devolve `{ initialized, sampleRoomId, sampleRoomCode, state, available }`. `available` é falso enquanto não existir `server/assets/sample-room.json`: o cliente nem tenta criar a sala, e a conta não fica marcada.
- `POST /api/v1/onboarding/sample-room` com `{ mode: 'auto' | 'restore' }`, que responde `{ created, roomId, code }` e obedece à chave `roomCreation`:
  - **auto:** na **mesma transação** da clonagem, `insert into user_onboarding (user_id) values ($1) on conflict do nothing returning user_id`.
    - Se nada voltar, a conta já foi inicializada: devolve o estado atual, sem clonar.
    - Duas abas ao mesmo tempo: a segunda espera a primeira terminar e cai no `do nothing`.
    - Se a clonagem falhar, tudo volta atrás e a próxima visita tenta de novo.
  - **restore:** sempre cria **uma nova** cópia, sem sobrescrever nada, e atualiza `sampleRoomId`. Rate limit de 5 por hora por usuário.
- Eventos: `sample_room_created` com `origin = auto | restore`, mais `room_created` com `from_sample: true`. O `sample_room_opened` é gravado em `events.get.ts` (`trackSampleRoomOpened`) quando o dono conecta numa sala cujo `id` é o `sampleRoomId` dele, no máximo uma vez a cada 6 h por sala (chave `sample-opened:<roomId>` no Redis), porque a stream reconecta a cada poucos minutos.

**Gatilho no cliente** (`app/layouts/desktop.vue` + `composables/useSampleRoom.ts`, primeira vez que a sessão está resolvida numa rota `/dashboard*` — não interrompe quem entrou logado na sala de outra pessoa):
- `GET /api/v1/onboarding`. Se `initialized` for falso e `available` verdadeiro, chamar `POST` com `mode: 'auto'`. Erros são silenciosos (a próxima visita tenta de novo).
- Depois, um `useDialog().ask` no tom do Joey: "Preparamos uma Sala de Exemplo para você testar. Abrir agora?", com os botões **Abrir** e **Depois**.
- Funciona também para as contas que já existem, na próxima visita.
- **Não recriar sozinho:** se o usuário excluir a sala de exemplo, nada acontece. A restauração é manual, pelo menu Arquivo da pasta Salas ("Restaurar Sala de Exemplo"). Na FT6 ela entra também no estado vazio e na janela Bem-vindo.
- Atualizar o capítulo 07 (salas) do manual com a Sala de Exemplo.

**Pronto quando:**
- duas abas abrindo a área de trabalho ao mesmo tempo, com conta nova, criam **uma** sala;
- excluir a sala não a recria;
- "Restaurar" cria uma nova.

---

## Teste de aceitação do Portão A (1 h)

Rodar o roteiro da seção 5 de [00-visao-geral.md](00-visao-geral.md) **em produção** e registrar o resultado no README. Se algum item falhar, o Portão A não abre: corrija e rode o roteiro inteiro de novo.

## Ao concluir a FT4

- [ ] Marcar as tarefas e o Portão A no README.
- [ ] Manual: capítulo 07 (Sala de Exemplo e restauração); capítulo 01, uma linha sobre o Kit Inicial.
- [ ] `CLAUDE.md`: um parágrafo sobre o Kit Inicial (`public/kit`, `lib/starterKit.ts`, `/kit/` em `imageUrls.ts`) e sobre a Sala de Exemplo (`server/assets/sample-room.json`, `scripts/export-sample-room.mjs`, `cloneSampleRoom`).
