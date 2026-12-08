# FT2 — Medição e funil

**Quando:** semanas 1 e 2 (até 20/12/2026) · **Esforço:** ≈ 9,5 h · **Portão:** A

**Objetivo:** responder toda segunda-feira, com dados, cinco perguntas: de onde vêm os visitantes, quem se cadastra, quem cria sala, quem joga de verdade e quem volta.

**Pré-requisitos:** FT1, com o backup restaurável antes da primeira migração nova.

**Ordem:** T1.1 → T1.3 → T1.2 → T1.4 → T1.5 → T1.6 → T7.1. Para publicar: migrar o Supabase **antes** do deploy e publicar a política v1.4 no mesmo deploy da medição.

---

## T1.1 Tabelas de medição (P0, 1 h)

Acrescentar em `server/db/schema.ts` e em `server/db/schema.cjs`, numa migração única gerada pelo drizzle-kit:

```ts
export const analyticsEventsTable = pgTable('analytics_events', {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    ts: timestamp('ts', { mode: 'date', withTimezone: true }).defaultNow().notNull(),
    type: text('type').notNull(),
    /** SET NULL: a conta excluída vira evento anônimo (a contagem histórica não muda). */
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    /** UUID aleatório do navegador (localStorage `vtt98_anon`); nunca e-mail, nome ou IP. */
    anonId: text('anon_id'),
    roomId: integer('room_id').references(() => roomsTable.id, { onDelete: 'set null' }),
    props: jsonb('props').$type<Record<string, string | number | boolean>>().notNull().default({}),
}, (t) => [
    index('analytics_events_type_ts_idx').on(t.type, t.ts),
    index('analytics_events_user_ts_idx').on(t.userId, t.ts),
    index('analytics_events_room_ts_idx').on(t.roomId, t.ts),
]).enableRLS()

/** Primeiro toque (origem) de cada conta, gravado na criação do usuário. */
export const userAcquisitionTable = pgTable('user_acquisition', {
    userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
    utmSource: text('utm_source'),
    utmMedium: text('utm_medium'),
    utmCampaign: text('utm_campaign'),
    ref: text('ref'),                  // ?ref= de parceiros/criadores
    referrerHost: text('referrer_host'),
    landingPath: text('landing_path'),
    firstSeenAt: timestamp('first_seen_at', { mode: 'date', withTimezone: true }),
    method: text('method'),            // credential | google | discord | facebook | twitter
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true }).defaultNow().notNull(),
}).enableRLS()

/** Sessão de jogo numa sala: aberta enquanto houver ticks do mestre (ver T1.5). */
export const roomSessionsTable = pgTable('room_sessions', {
    id: serial('id').primaryKey(),
    /** SET NULL: excluir a sala não apaga o histórico de sessões. */
    roomId: integer('room_id').references(() => roomsTable.id, { onDelete: 'set null' }),
    /** Cópia de rooms.user_id no início da sessão. */
    ownerId: text('owner_id').references(() => user.id, { onDelete: 'set null' }),
    startedAt: timestamp('started_at', { mode: 'date', withTimezone: true }).defaultNow().notNull(),
    lastTickAt: timestamp('last_tick_at', { mode: 'date', withTimezone: true }).notNull(),
    maxParticipants: integer('max_participants').notNull().default(1),
    minutesWith2plus: integer('minutes_with_2plus').notNull().default(0),
    qualifiedAt: timestamp('qualified_at', { mode: 'date', withTimezone: true }),
    isDemo: boolean('is_demo').notNull().default(false),
}, (t) => [
    index('room_sessions_room_tick_idx').on(t.roomId, t.lastTickAt),
    index('room_sessions_qualified_idx').on(t.qualifiedAt),
]).enableRLS()
```

- Registrar as tabelas em `tables` (`server/utils/drizzle.ts`), se esse for o padrão de acesso usado pelas rotas.
- A retenção de 180 dias dos eventos fica para o job diário da FT7, porque os dados só chegam a 180 dias em junho.

**Pronto quando:** a migração estiver aplicada no Postgres local e no Supabase, e uma inserção de teste seguida de remoção funcionar.

## T1.3 Helper de cliente, endpoint e `trackServer` (P0, 1 h)

**Lista compartilhada** em `lib/analyticsEvents.ts`: os tipos aceitos do cliente (`CLIENT_EVENT_TYPES`), os de servidor (`SERVER_EVENT_TYPES`) e, para cada tipo, as chaves de `props` permitidas. Nenhuma outra chave é gravada.

**Cliente** em `app/utils/track.ts` (auto-importado). O código da v1 serve, com estes ajustes:
- fila em memória, `flush` a cada 2 s ou quando a aba é escondida (`visibilitychange`), no máximo 20 eventos por lote;
- `navigator.sendBeacon('/api/e', blob)`, com `fetch(..., { keepalive: true })` como reserva;
- `getAnonId()` com a chave `vtt98_anon` no localStorage (dentro de try/catch);
- o cliente nunca manda `userId`: o servidor descobre pela sessão.

**Servidor** em `server/api/e.post.ts`:
- recusa corpos acima de 16 KB, descarta tipos fora de `CLIENT_EVENT_TYPES` e chaves fora da lista, limita cada valor a 80 caracteres;
- usuário opcional via `auth.api.getSession({ headers: event.headers })`, sem erro quando não há sessão;
- quando o evento traz `room` (o código), resolve o `roomId` no servidor;
- `enforceRateLimit(event, [{ key: \`e:ip:${clientIp(event)}\`, max: 60, window: 60 }])`, 1 comando Redis por lote;
- responde **204**, e falha de gravação nunca chega ao usuário (log e segue).
- [verificar] que `server/middleware/origin.ts` aceita o POST do `sendBeacon` (que envia `Origin` do próprio site). Teste com o DevTools aberto.

**Servidor (eventos internos)** em `server/utils/analytics.ts`:
```ts
export function trackServer(event: H3Event | null, type: ServerEventType,
  data: { userId?: string | null, anonId?: string | null, roomId?: number | null, props?: Record<string, string | number | boolean> } = {}): void
```
- insere sem atrasar a resposta: `event.waitUntil(promise)` quando existir [verificar no Nitro da versão instalada], senão `promise.catch(log)`;
- nunca lança erro.

**Pronto quando:**
- com o uBlock Origin ligado, os eventos de servidor continuam chegando;
- com ele desligado, um lote do cliente chega;
- um tipo inventado é descartado.

## T1.2 Catálogo de eventos e instrumentação mínima (P0, 2 h)

O catálogo foi conferido contra o código. **Os eventos em negrito são o mínimo do Portão A**; os demais entram junto com a fase indicada.

| Evento | Origem | Onde instrumentar | Props |
| --- | --- | --- | --- |
| **signup_completed** | servidor | `databaseHooks.user.create.after` em `server/utils/auth.ts` (T1.4) | method, utm_source, utm_medium, utm_campaign, ref |
| login | servidor | `databaseHooks.session.create.after` | method |
| **room_created** | servidor | `server/api/v1/rooms/index.post.ts` | has_password, require_approval, from_sample |
| **sample_room_created** | servidor | FT4 (T2.3) | origin: auto, restore |
| **sample_room_opened** | servidor | `events.get.ts`, quando o dono conecta na sala de exemplo (FT4) | — |
| **invite_link_copied** | cliente | `copyRoomLink` em `composables/useResourceActions.ts`; janela Convidar (FT5) | source: pasta, janela, whatsapp, share |
| **guest_joined** | servidor | `server/api/rooms/[code]/join.post.ts`, quando a entrada é concedida | approval: auto, approved; device: mobile, desktop (pelo User-Agent, grosseiro) |
| join_request_denied | servidor | `approve.post.ts` com `approve: false` | — |
| participant_kicked | servidor | `kick.post.ts` | — |
| **dice_rolled** | servidor | `server/api/rooms/[code]/dice.post.ts` | by: gm, player; hidden; source (novo campo opcional do corpo: dados, opcoes, presets, notacao, moeda) |
| **table_activity** | servidor | `live.post.ts` (só o dono publica), no máximo 1 por sala por minuto por instância (`Map` em memória) | kind: token, drawing |
| scene_switched | servidor | `rooms/[id]/index.patch.ts` quando `sceneId` muda | — |
| room_saved | servidor | `rooms/[id]/index.put.ts` | — |
| room_closed | servidor | PATCH com `isOpen: false` | — |
| **upload_completed** | servidor | `tokens`, `scenarios`, `documents` (`index.post.ts` e `[id].put.ts`) | kind, bytes_in, bytes_out |
| **upload_rejected** | servidor | mesmas rotas, no `catch` da validação | kind, reason: formato, tamanho, cota, taxa, chave |
| **session_qualified** | servidor | T1.5 | participants |
| document_opened | cliente | abertura do visualizador na sala | — |
| drawing_used | cliente | primeira ferramenta de desenho usada por sessão | tool |
| initiative_used | cliente | janela de iniciativa | action |
| manual_opened | cliente | `useDesktop().openHelp` | via: f1, menu |
| checklist_item_done | servidor | FT6 (T2.4) | item |
| quota_warning_shown | cliente | FT7 (T4.1) | — |
| client_error | cliente | FT7 (T5.4) | fingerprint, route |
| sse_reconnected | cliente | FT8 (T5.5) | gap_seconds, attempts |
| tour_*, feedback_sent | — | backlog | — |

- `dice.post.ts` hoje recebe `notation`, `hidden` e `coin`. O `source` é um campo novo e opcional que o `DiceRoller.vue` passa a mandar, validado contra a lista fixa.
- Nada de nome de jogador, texto de rolagem ou nome de sala em `props`.

**Pronto quando:** cada evento em negrito aparecer na tabela ao executar o fluxo correspondente em produção.

**Como ficou (08/12/2026, testado no local):**
- **`guest_joined`**: o `/join` é chamado de novo a cada recarga da página e a cada consulta de quem espera aprovação. Por isso a entrada conta uma vez por participante e sala, com um `SET NX` no Redis (`markFirstJoin` em `server/utils/roomParticipants.ts`, mesmo prazo do token, 12 h).
  - Custa 1 comando por entrada concedida, nada no heartbeat.
  - O evento sai no `/join` do próprio convidado, quando ele entra de fato: assim o `device` vem do User-Agent dele, não do mestre que aprovou.
  - `approval` é `approved` quando a sala exige aprovação, e `auto` nos demais casos. Quem espera (202) não gera evento.
  - Sem Redis (participante `anonimo`), não há evento.
- **`table_activity`**: o `kind` compara os desenhos do POST com os do último POST visto na mesma instância. O primeiro evento de cada sala nessa instância sai como `token`. Basta para responder "a mesa teve atividade?".
- **`dice_rolled`**: o `DiceRoller.vue` manda `source` com a aba ativa (`dados`, `opcoes`, `presets` ou `notacao`). Quando a caixa "cara ou coroa" está marcada e a notação tem d2, manda `moeda`. Um valor fora da lista é ignorado.
- **`upload_completed` e `upload_rejected`**: ficam em `storeUploadedImage` (`server/utils/api.ts`), que serve tokens, cenários e documentos, tanto na criação quanto na substituição.
  - O `StoredImage` passou a trazer `bytes`.
  - Os erros de imagem levam `data.reason` (`formato` ou `tamanho`).
  - `cota`, `taxa` e `chave` entram com a FT3 e a FT7.
- **`invite_link_copied`**: sai do `copyRoomLink`, no menu de contexto da pasta Salas e nas Propriedades, com `source: pasta`. A janela Convidar vem na FT5.
- **Teste local:** um roteiro com uma conta de teste exercitou cada fluxo:
  - upload válido e inválido, criação da sala e entrada de convidados (celular e desktop);
  - convidado recarregando e convidado com aprovação (espera, aprovação, recarga);
  - rolagens de jogador e de mestre (escondida, moeda e com fonte inválida);
  - dois POSTs ao vivo seguidos.

  Saíram exatamente os 10 eventos esperados.

## T1.4 Atribuição de primeiro toque (P0, 1,5 h)

**Cliente** em `app/plugins/first-touch.client.ts`:
- se não existe o cookie `vtt98_ft` **e** a URL tem `utm_source`, `utm_medium`, `utm_campaign` ou `ref`, **ou** o `document.referrer` é de outro host, grava `vtt98_ft`;
- conteúdo: JSON compacto (`s`, `m`, `c`, `r`, `h` = host do referrer, `p` = caminho de entrada, `t` = data), com valores em minúsculas, cada um limitado a 80 caracteres e codificado com `encodeURIComponent`;
- atributos: `Max-Age` de 30 dias, `Path=/`, `SameSite=Lax`, `Secure`;
- nunca sobrescreve um cookie existente.

**Servidor** em `server/utils/auth.ts`, com `databaseHooks.user.create.after(user, ctx)`:
- lê o cookie a partir de `ctx` [verificar o formato do contexto no better-auth 1.6: `ctx.request`/`ctx.headers`], valida e grava em `user_acquisition`;
- `method` sai da rota: `/sign-up/email` = `credential`, `/callback/<id>` = o provedor;
- dispara `trackServer(..., 'signup_completed', ...)` com os mesmos campos;
- qualquer erro é só registrado no log e **nunca** impede o cadastro.

**Login social funciona:** o retorno do provedor (`/api/auth/callback/<id>`) é uma navegação GET de nível superior, e cookies `SameSite=Lax` do próprio domínio vão junto.

**Convenção de UTMs** (minúsculas, sem espaços):

| Canal | utm_source | utm_medium | utm_campaign |
| --- | --- | --- | --- |
| Grupo de Facebook | facebook | grupo | nome-do-grupo |
| Bio do Instagram | instagram | bio | perfil |
| Post ou vídeo no Instagram | instagram | video | slug-do-video |
| X | x | post | slug-do-post |
| Bluesky | bluesky | post | slug-do-post |
| Discord de comunidade | discord | comunidade | nome-do-servidor |
| TikTok ou Shorts | tiktok ou youtube | video | slug-do-video |
| Reddit ou fórum | reddit ou forum | post | nome-da-comunidade |
| E-mail aos cadastrados (Admin > E-mail) | email | reativacao | jan-2027 |
| Rodapé do jogador na sala (FT5) | convite | sala | rodape-jogador |
| Parceiro ou criador | parceiro | criador | nome-do-criador (ou `?ref=nome`) |

**Pronto quando:**
- abrir `/?utm_source=teste&utm_medium=manual&utm_campaign=t1` numa janela anônima e criar conta por e-mail grava os três valores em `user_acquisition`;
- o mesmo vale com o login do Google.

**Como ficou (08/12/2026, testado no local):**
- **No better-auth 1.7** o hook recebe `(user, ctx)`:
  - a rota está em `ctx.path`: `/sign-up/email` ou `/callback/:id`, com o provedor em `ctx.params.id`;
  - os cabeçalhos estão em `ctx.headers` ou em `ctx.request.headers`.
- **O hook `after` roda depois do commit** (`queueAfterTransactionHook`), então a FK de `user_acquisition` já encontra o usuário.
- **Um erro lançado no hook é relançado pelo better-auth e derrubaria o cadastro.** Por isso `recordSignup` não espera a gravação e nunca lança. A gravação fica viva com `keepAliveUntil`, o `waitUntil` do `@vercel/functions`, que está em `server/utils/analytics.ts`.
- **Toda conta nova ganha uma linha em `user_acquisition`.** Sem cookie, só o `method` vem preenchido, e assim o funil sabe contar quem chegou "direto".
- **O cookie só é gravado quando há o que atribuir:** UTM, `ref` ou um referrer de outro host. Os valores vão em minúsculas e são cortados em 80 caracteres. Fora de `https`, o cookie sai sem `Secure`, para funcionar em `localhost`.
- **Limitação conhecida:** quem volta do provedor no login social chega com o referrer do provedor (por exemplo `accounts.google.com`). Se essa pessoa ainda não tinha cookie, ele é gravado nessa hora, mas a conta dela já foi criada. Só pesaria num segundo cadastro no mesmo navegador dentro de 30 dias.

## T1.5 Sessões qualificadas (P0, 1,5 h)

**Definição:** uma **sessão** existe enquanto o mestre (dono) está conectado à sala. Ela é **qualificada** quando soma **30 minutos** com 2 ou mais pessoas conectadas, mestre incluído. Uma sessão sem o mestre não conta, porque sem ele nada se move.

**Onde:** no heartbeat que já existe em `server/api/rooms/[code]/events.get.ts`. A stream do dono já chama `listPresence(code)` a cada 20 s.
- Só nas streams do dono (`isOwner`), a cada 3º heartbeat (≈ 60 s), chamar `tickRoomSession(room, count)` de um novo `server/utils/roomSessions.ts`, com `count = participants.length` da lista já obtida.
- Custo: **zero comandos Redis e zero invocações extras**; 1 ou 2 consultas ao Postgres por sala por minuto.

**Algoritmo** (Postgres):
1. Procurar a sessão aberta: `room_id = $1 and last_tick_at > now() - interval '15 minutes'`, a mais recente.
   - Se não houver, criar uma dentro de uma transação com `pg_advisory_xact_lock(room_id)`, para que duas abas do mestre não criem duas sessões.
   - Na criação, `last_tick_at = now() - interval '1 minute'`, para o primeiro tick já contar.
2. Atualizar de forma atômica (o tick que perder a corrida não altera nada):
   ```sql
   update room_sessions set
     last_tick_at = now(),
     max_participants = greatest(max_participants, $n),
     minutes_with_2plus = minutes_with_2plus + (case when $n >= 2 then 1 else 0 end),
     qualified_at = case
       when qualified_at is null and minutes_with_2plus + (case when $n >= 2 then 1 else 0 end) >= $quorum
       then now() else qualified_at end
   where id = $id and last_tick_at < now() - interval '55 seconds'
   returning (qualified_at = now()) as just_qualified, max_participants;
   ```
3. Se `just_qualified` vier verdadeiro, disparar `trackServer(event, 'session_qualified', { roomId, userId: ownerId, props: { participants } })`.
4. Uma sessão sem tick por 15 minutos deixa de ser aberta. Não há job de fechamento.

- `$quorum` = 30, com sobreposição por `SESSION_QUALIFY_MINUTES` (por exemplo, `2` no `.env` local, para testar em minutos).
- O `isDemo` fica falso até existir a sala de demonstração (backlog).

**Pronto quando:**
- mestre + 1 jogador (abas em navegadores diferentes) por 31 min preenchem `qualified_at` e geram o evento;
- o mestre sozinho por 31 min deixa `minutes_with_2plus = 0`;
- o mestre com 2 abas não conta minutos em dobro (≤ 31).

**Como ficou (08/12/2026, testado no local):**
- **Cadência dos ticks:** o tick sai no 1º, 4º, 7º… heartbeat (20 s, 80 s, 140 s, 200 s e 260 s), não no 3º. A Vercel encerra cada stream aos 300 s. Começando pelo 3º, cada stream daria só 4 ticks em ~5 min, e a sessão levaria ~37 min reais para somar 30. Começando pelo 1º, sai 1 tick por minuto mesmo com as reconexões.
- **Custo da sessão:**
  - procurar a sessão aberta é 1 `select`, sem transação;
  - só quando não há sessão aberta entra a transação com `pg_advisory_xact_lock(7401, room_id)`, que confere de novo e insere;
  - depois vem o `update` atômico da especificação;
  - nenhum comando Redis a mais, porque a contagem vem da `listPresence` que o heartbeat já fazia.
- **Contagem de participantes:** o mestre com várias abas conta como 1, porque a presença é por participante.
- **Teste no local:** com `SESSION_QUALIFY_MINUTES=2`, durante ~3,5 min, com duas salas ao mesmo tempo:

  | Sala | Resultado |
  | --- | --- |
  | Mestre sozinho, 2 abas | `minutes_with_2plus = 0`, sem qualificação |
  | Mestre com 2 abas + convidado | 4 minutos (sem contar em dobro); qualificou aos 2; um único `session_qualified` com `participants: 2` |

  Cada sala teve uma única sessão.
- Quem testar de novo deve tirar a variável do `.env` depois.

## T1.6 Applet "Funil" no painel de Administração (P0, 1,5 h)

- `server/api/v1/admin/funnel.get.ts` (`requireAdmin`) devolve as **últimas 8 semanas**:
  - cadastros (`signup_completed`);
  - mestres com sala (`room_created`, por usuário distinto);
  - mestres que convidaram (`invite_link_copied`);
  - salas com visitante (`guest_joined`, por sala distinta);
  - sessões qualificadas;
  - **mestres ativos** (2 ou mais sessões qualificadas em 14 dias, por `room_sessions.owner_id`);
  - mediana de minutos entre o cadastro e a primeira ação (`table_activity`, `dice_rolled`, `upload_completed`, `room_created`);
  - origem dos cadastros (`utm_source`, `ref`, host do referrer ou "direto");
  - fatia de `guest_joined` com `device = mobile`.
- **Excluir as contas internas** por padrão (`role = 'admin'` e os IDs em `ANALYTICS_EXCLUDE_USER_IDS`), com um controle "Incluir contas internas". Muito do tráfego atual é seu.
- `app/components/apps/admin/` ganha o applet "Funil", registrado em `app/desktop/adminTools.ts`, com tabela (`UiListView` em detalhes) e botão **Exportar CSV**, que gera o arquivo no navegador.
- Atualizar o `content/manual/16-administracao.md`.

**SQL de reserva** (editor do Supabase), caso o applet quebre:
```sql
select date_trunc('week', ts) as semana,
  count(distinct user_id) filter (where type = 'signup_completed')   as cadastros,
  count(distinct user_id) filter (where type = 'room_created')       as mestres_com_sala,
  count(distinct user_id) filter (where type = 'invite_link_copied') as mestres_que_convidaram,
  count(distinct room_id) filter (where type = 'guest_joined')       as salas_com_visitante
from analytics_events group by 1 order by 1 desc;

select count(*) as mestres_ativos from (
  select owner_id from room_sessions
  where qualified_at > now() - interval '14 days' and not is_demo
  group by owner_id having count(*) >= 2) t;
```

**Pronto quando:** o applet mostrar números coerentes com os dados de teste, você conseguir explicar cada número e o CSV abrir numa planilha.

**Como ficou (08/12/2026, testado no local):**
- **Semanas:** de segunda a domingo, no horário de Brasília (`America/Sao_Paulo`). Em UTC, a semana viraria no domingo às 21h. A semana atual aparece marcada como "(atual)".
- **Contas internas:** saem os administradores e as contas de `ANALYTICS_EXCLUDE_USER_IDS` (ids separados por vírgula).
  - A variável é opcional. Ponha nela, na Vercel, as contas de teste que não são admin.
  - A exclusão vale também pelo dono da sala, porque `guest_joined` não traz o id do mestre.
  - A opção **Incluir contas internas** (`?internal=1`) desliga a exclusão.
- **Mestres ativos:** conta 2 ou mais sessões qualificadas nos 14 dias até o fim da semana. Na semana atual, conta até agora.
- **Até a 1ª ação:** mediana entre o `signup_completed` e o primeiro `table_activity`, `dice_rolled`, `upload_completed` ou `room_created` da mesma conta. Só entram os cadastros feitos depois que a medição entrou no ar. A coluna mostra também quantos já agiram.
- **Origem:** a primeira que existir entre `utm_source`, `ref: <nome>`, o host do referrer e "direto". O período é o das 8 semanas, a partir de `user_acquisition`.
- **CSV:** separado por `;`, com BOM UTF-8, para o Excel e o LibreOffice em pt-BR abrirem direto. Traz a tabela e, depois de uma linha em branco, as origens.
- **Ícone:** é a lupa (`search`), porque Estatísticas já usa o monitor.
- **Teste local:**
  - dados semeados (dois mestres em duas semanas e um admin com sala, visitantes e sessões): todos os números bateram, com e sem as contas internas;
  - quem não é admin recebe 403;
  - no Chrome, o applet abriu, a opção recalculou a tabela e o CSV saiu certo.

## T7.1 Política v1.4 e termos (P0, 1 h): publicar no mesmo deploy da medição

A coleta começa quando a FT2 entra no ar, então a política precisa descrevê-la nesse mesmo momento.

**Política** (`app/pages/privacidade.vue`), passando para a versão 1.4 com data de vigência nova:
- eventos de uso do produto (quais categorias, sem conteúdo nem nomes) e retenção de 180 dias;
- identificador aleatório do navegador (`vtt98_anon`, localStorage);
- cookie de primeiro toque `vtt98_ft` (30 dias, só dados de campanha e de origem);
- medição de sessões nas salas (contagem de participantes, sem nomes);
- relatórios de erro (entram na FT7, mas já ficam descritos aqui);
- backups semanais cifrados, retidos por 90 dias;
- monitor de disponibilidade (não trata dados pessoais).
- Base legal: legítimo interesse [revisar com fonte confiável]. Manter intactas as seções 3.1, 6 e 11 (`#exclusao-de-dados`), que tratam do login social.

**Termos** (`app/pages/termos.vue`): sem mudança obrigatória nesta fase. A **idade mínima** é uma decisão pendente do Plano de Ação; quando for tomada, atualizar os dois documentos.

**Pronto quando:** a v1.4 estiver no ar no mesmo deploy em que os eventos começam a ser gravados.

**Como ficou (08/12/2026, testado no local):**
- **Decisão sobre cookies:** fica com a opção A, legítimo interesse com aviso e recusa, sem banner de consentimento prévio. O motivo é que o consentimento prévio perderia a atribuição da T1.4 de quem ignora o aviso. O teste de balanceamento está em `docs/preparacao/lia-medicao.md`. Antes do lançamento, convém uma revisão jurídica junto com o guia de cookies da ANPD.
- **Código:**
  - `app/utils/measurement.ts` guarda a escolha em `vtt98_medicao` (`on`/`off`). O Global Privacy Control vale como recusa.
  - Com a recusa, `track()` não grava nem envia nada, e o plugin de primeiro toque não grava cookie. `vtt98_anon` e `vtt98_ft` são apagados na hora.
- **Aviso:** `MeasurementNotice` (em `app.vue`) é uma janelinha Win98 no canto inferior direito, que aparece na primeira visita em qualquer página e não bloqueia nada.
  - Botões "Não permitir medição" e OK. O × também mantém a medição ligada.
  - Para mudar depois, há `WebsiteMeasurementPreference` em `/privacidade#medicao`.
- **Política v1.4:**
  - resumo;
  - §3.2: eventos, identificador, origem e sessões;
  - §3.3: visitantes contados só pelo tipo de aparelho;
  - §4: nova finalidade;
  - §5;
  - §6: sai a Grafana, que não existe no código, e entra o GitHub (backups cifrados); o monitor aparece como serviço que não recebe dados pessoais;
  - §9: backups;
  - §10: prazos de 180, 90 e 30 dias;
  - §11;
  - §13: tabela de cookies e de armazenamento, mais o controle.
  - As seções 3.1, 6 (o parágrafo do login social) e 11 (`#exclusao-de-dados`) ficaram como estavam.
- **Retenção:** a política promete 180 dias também para `room_sessions`. O job diário da FT7 foi ajustado para apagar essa tabela.
- **Limite conhecido:** a recusa vale para o navegador. Para os eventos que o servidor grava ligados à conta, a oposição é por e-mail, como a política diz. Se os pedidos aparecerem, dá para criar uma preferência na conta.
- **Teste no Chrome:**
  - aviso na primeira visita, na política e no login;
  - a recusa apaga `vtt98_anon` e `vtt98_ft`;
  - a visita com `utm_source` depois da recusa não grava cookie;
  - `track()` com a recusa faz 0 envios, e depois de religar faz 1;
  - a caixa na política religa a medição.

---

## Ao concluir a FT2

- [x] Migração aplicada no Supabase **antes** do deploy.
- [ ] Marcar as tarefas no README.
- [x] Manual: capítulo 16 (Funil).
- [x] `CLAUDE.md`: acrescentar um parágrafo curto sobre a medição (`trackServer`, `track`, `/api/e`, `lib/analyticsEvents.ts`, regra de não gravar dados pessoais em `props`).
