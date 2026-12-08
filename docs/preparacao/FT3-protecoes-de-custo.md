# FT3 — Proteções de custo

**Quando:** semana 2 (14/12 a 20/12/2026) · **Esforço:** ≈ 3,5 h, mais 1,5 h se a T4.8 for puxada pela T4.0 · **Portão:** A

**Objetivo:** fechar os três vazamentos de armazenamento que existem hoje (órfãos, mapas sem compressão, tokens em PNG) e ter um botão de emergência antes de convidar pessoas.

**Pré-requisitos:** FT2, porque as tarefas registram `upload_completed`/`upload_rejected`.

**Ordem:** T4.6a → T4.2 → T4.4 → (T4.8).

---

## T4.6a Apagar o arquivo do Blob ao excluir ou substituir (P0, 1 h)

**Hoje:** `deleteOwnedRow` (`server/utils/api.ts`) só apaga a linha, e o `PUT` com imagem nova não apaga a antiga. Os arquivos ficam órfãos no Blob e ocupam o 1 GB.

- **Excluir** (`tokens/[id].delete.ts`, `scenarios/[id].delete.ts`, `documents/[id].delete.ts`): `deleteOwnedRow` já devolve a linha removida (`.returning()`). Com as URLs dela (`image`, e `fullImage` no caso de documentos), chamar `deleteUnreferencedBlobs(urls)`, de `server/utils/accountCleanup.ts`.
  - Essa função já confere se a URL ainda aparece em **qualquer** tabela (tokens, documentos, cenários e JSON de cenas e salas), então duplicatas e tokens colocados em cenas ficam protegidos.
- **Substituir** (`[id].put.ts` com arquivo novo): ler as URLs antigas antes do `update`; depois do `update`, chamar `deleteUnreferencedBlobs(antigas)`.
- **Excluir cena com cenário em cascata:** o FK `scenes.scenario_id` tem `ON DELETE CASCADE`. Excluir um **cenário** apaga as cenas dele, e as imagens dos tokens dessas cenas continuam protegidas enquanto o token existir na biblioteca.
- Rodar em segundo plano (`event.waitUntil`, ou `promise.catch(log)`), sem atrasar a resposta.
- [verificar] se `del` conta como operação do Blob no Hobby.
- URLs de `/kit/` e as antigas de `public/` não são do Blob (`isOwnBlobUrl` devolve falso) e nunca são apagadas.

**Pronto quando:**
- criar um token e excluí-lo remove o arquivo do Blob (conferir no painel do Blob; a CDN pode servir uma cópia em cache por um tempo);
- duplicar um token (mesma URL) e excluir uma das cópias mantém o arquivo;
- substituir a imagem de um cenário remove a antiga.

**Como ficou (08/12/2026):**
- **Funções:** em `server/utils/accountCleanup.ts` ficam `imageUrlsOfRows(rows)` e `releaseImages(event, urls)`.
  - `imageUrlsOfRows` junta `image`/`fullImage` da linha e dos itens de `tokens` (cenas) e `snapshot.tokens` (salas).
  - `releaseImages` chama `deleteUnreferencedBlobs` em segundo plano, com `keepAliveUntil`, e nunca lança.
- **Exclusão:** `deleteOwnedRow` libera as imagens das linhas excluídas. Isso vale para tokens, cenários e documentos, e também para cenas e salas, cujos itens só são apagados quando nenhuma linha os usa mais.
- **Substituição:** `updateUploadableResource` lê a linha antes (e dá 404 sem gravar nada no Blob se ela não for do usuário). Depois do `update`, libera as URLs antigas que a linha não usa mais.
- **Custo:** `del()` não é cobrado no Blob (só conta para o limite de taxa), segundo a página de preços da Vercel.
- **Limite conhecido:** um token excluído da biblioteca enquanto está num rascunho de sala ainda não salvo (Redis) perde a imagem. É raro e aceito; a varredura considera os rascunhos.
- **Varredura única** (`scripts/blob-orphans.mjs`, dry-run por padrão, `--delete` para apagar):
  - considera "em uso" qualquer URL citada em qualquer tabela do banco de produção ou do local (o store é o mesmo) e nos rascunhos do Redis;
  - ignora envios das últimas 2 h;
  - em 08/12/2026 apagou 16 órfãos (14 arquivos de documentos e 2 cenários, 1,1 MB). Ficaram 30 arquivos, todos em uso.
  - Serve de base para a T4.6b (backlog).

## T4.2 Pipeline WebP para cenários e tokens (P0, 1 h)

**Hoje** (`server/utils/imageStorage.ts`): cenários usam `skipResize` e mantêm resolução e formato originais. Tokens são reduzidos a 500 px, mas continuam PNG ou JPEG. Documentos já geram duas versões WebP.

- **Cenários:** converter para WebP com qualidade 85, aplicar `.rotate()` (EXIF) e limitar o lado maior a **4096 px** (`fit: 'inside'`, `withoutEnlargement`). O mapa continua nítido e o arquivo cai muito.
  - [decidir] 4096 ou 3072, testando no celular (T2.6): mapas grandes pesam na memória de telefones.
- **Tokens:** converter para WebP com qualidade 90 (a transparência é mantida) e manter o limite de 500 px.
- **GIF animado:** manter como GIF, ou converter com `sharp(buffer, { animated: true })` para WebP animado [decidir]. Não deixar o GIF virar imagem parada sem aviso.
- `storeImage` passa a devolver também `bytes` (o tamanho do buffer enviado), que a T4.1 grava.
- Metadados: o sharp já remove EXIF e GPS por padrão (sem `withMetadata`). Manter assim.
- **Sem retrabalho:** os arquivos já enviados ficam como estão, sem backfill de conversão.

**Pronto quando:**
- um mapa PNG de 5000×5000 é gravado como WebP com no máximo 4096 px e bem menor;
- um token PNG com transparência mantém a transparência;
- `upload_completed` registra `bytes_in` e `bytes_out`.

**Como ficou (08/12/2026):**
- **Perfis:** `storeImage(prefix, base, buffer, profile)` em `server/utils/imageStorage.ts` recebe `ImageProfile`. A opção dos recursos passou de `skipImageResize` para `imageProfile`; cenários usam `'scenario'`.
  - `token`: lado maior de 500 px. Gera WebP com perdas (qualidade 90) e sem perdas, e grava o menor. Arte em pixels e ícones saem idênticos e menores; fotos saem com perdas. A transparência é mantida.
  - `scenario`: lado maior de 4096 px, WebP com perdas (qualidade 85).
  - Todos passam por `.rotate()` (EXIF) e `withoutEnlargement`, sem metadados.
- **Decisões:**
  - 4096 px para mapas, a revisar no celular na T2.6;
  - GIF animado vira **WebP animado**, com todos os quadros redimensionados. `height` é a de um quadro (`pageHeight`). No canvas (Konva), um GIF já mostrava só o primeiro quadro, e isso não mudou.
- **Teste local, com o Blob real:**
  - um mapa PNG de 5000×5000 e 2,5 MB virou WebP de 4096×4096 e 345 KB (−86%);
  - um token de 800×600 com alfa virou 500×375, com o canto transparente;
  - arte em pixels de 32×32 voltou pixel a pixel (sem perdas);
  - um GIF de 3 quadros virou WebP de 3 quadros;
  - `upload_completed` registrou os bytes de entrada e saída.
  - O envio do mapa levou cerca de 2,3 s no local.

## T4.4 Chaves gerais (kill switch) (P0, 1,5 h)

**Chaves:**

| Chave | Efeito quando desligada |
| --- | --- |
| `uploads` | Envios recusados com 503 |
| `signups` | Cadastros recusados |
| `roomCreation` | Criação de salas recusada |
| `liveStreams` | Novas streams SSE recusadas (emergência de consumo; as já abertas seguem até reconectar) |
| `analytics` | `/api/e` e `trackServer` viram nada |

**Armazenamento:** `server/utils/featureFlags.ts`.
- Hash `flags` no Redis, lido com `HGETALL` e guardado em cache na memória por 30 s por instância (≈ 1 comando a cada 30 s por instância quente).
- **Sobreposição por variável de ambiente:** `FLAG_UPLOADS=off` etc. É o caminho de emergência quando o problema é o próprio Upstash (cota estourada) e exige redeploy.
- Se o Redis falhar, tudo fica **ligado**, coerente com "Redis é reforço, não dependência".

**Onde cada chave é lida:**

| Chave | Ponto de leitura |
| --- | --- |
| `uploads` | Rotas de upload (`POST` e `PUT` com arquivo de tokens, scenarios e documents): 503 com "O envio de imagens está pausado temporariamente. Tente mais tarde." e `upload_rejected` com `reason = chave` |
| `signups` | `hooks.before` para `/sign-up/email` e `databaseHooks.user.create.before` para contas sociais novas (lança `APIError`); a página de cadastro mostra a mensagem |
| `roomCreation` | `server/api/v1/rooms/index.post.ts` |
| `liveStreams` | `server/api/rooms/[code]/events.get.ts`, antes de abrir a stream |
| `analytics` | `server/api/e.post.ts` e `trackServer` |

**Painel:**
- `server/api/v1/admin/flags.get.ts` e `flags.put.ts`, com `requireAdmin` e, no PUT, `logAdminAction('flags.update', ...)`;
- applet "Chaves do sistema" em `app/desktop/adminTools.ts`, com caixas de seleção e o lembrete "efeito em até 30 s" (desde 08/12/2026: janela "Configuração do Sistema", estilo msconfig, com abas Geral/Inicializar/Serviços — `AdminSystemConfigApp.vue`);
- atualizar o capítulo 16 do manual.

**Pronto quando:**
- desligar `uploads` faz um envio em outro navegador receber a mensagem em até 30 s, com a ação na auditoria;
- religar restaura;
- com `FLAG_UPLOADS=off` no ambiente, o envio é recusado mesmo com o Redis dizendo "ligado".

**Como ficou (08/12/2026):**
- **Módulo:** `server/utils/featureFlags.ts` tem `getFlags`, `isFlagOn`, `requireFlag` (503 com a mensagem e `data.reason = 'chave'`) e `writeFlags`.
  - O hash fica em `flags`, com os valores `on`/`off`; uma chave ausente conta como ligada.
  - O cache dura 30 s por instância. Se o Redis falhar, tudo fica ligado.
  - O ambiente desliga uma chave com `FLAG_UPLOADS`, `FLAG_SIGNUPS`, `FLAG_ROOM_CREATION`, `FLAG_LIVE_STREAMS` ou `FLAG_ANALYTICS` igual a `off`.
- **Onde cada chave é lida:**
  - `uploads`: `storeUploadedImage`, que cobre tokens, cenários e documentos, tanto no POST quanto no PUT. Grava `upload_rejected` com o motivo `chave`.
  - `signups`: `hooks.before` em `/sign-up/email` (503 `SIGNUPS_PAUSED`) e `databaseHooks.user.create.before` no login social. O social volta com `?error=signups_paused`, já traduzido em `lib/socialProviders.ts`.
  - `roomCreation`: `rooms/index.post.ts`.
  - `liveStreams`: `events.get.ts`, antes de abrir a stream.
  - `analytics`: `/api/e`, que responde 204 sem tocar no Redis nem no banco, e `trackServer`, que não grava.
- **Cliente:** a sala agora espera cada vez mais entre as reconexões quando a stream é recusada (2 s, dobrando até 60 s, e zera quando conecta). Antes eram 2 s fixos, o que martelaria o servidor com `liveStreams` desligada.
- **Painel:**
  - `GET` e `PUT /api/v1/admin/flags`; o PUT exige `requireAdmin` e registra `flags.update` na auditoria com o que mudou;
  - applet "Chaves do sistema" (ícone `settings`), com confirmação a cada mudança e aviso quando a variável do ambiente prevalece — substituído pela janela "Configuração do Sistema" (ícone `computer`), que confirma ao desligar algo e mostra a variável do ambiente na coluna Origem;
  - capítulo 16 do manual atualizado.
- **Teste local** (o Redis é o mesmo da produção, mas a produção ainda não lia o hash `flags`; o teste deixou tudo ligado):
  - cada chave recusa ou ignora quando desligada e volta ao normal quando religada;
  - o login de conta existente segue com os cadastros desligados;
  - uma mudança feita direto no Redis (como faria outra instância) valeu em 30,8 s depois da última leitura;
  - `FLAG_UPLOADS=off` venceu o Redis ligado;
  - o applet, no Chrome, pediu confirmação, gravou e registrou na auditoria.

## T4.8 Reduzir comandos Redis por participante (P0 se a T4.0 indicar, 1,5 h)

Só entra aqui se a projeção da T4.0 passar de 70% da cota do Upstash; senão, fica na FT7. Medir de novo depois de cada mudança.

- **Heartbeat** de 20 s para 30 s, e `PRESENCE_STALE_MS` de 60 s para 90 s (`server/utils/roomParticipants.ts`). A presença demora um pouco mais para refletir saídas, o que é aceitável.
- **Um script por heartbeat:** juntar `touchStream` e `touchPresence` (hoje ≈ 4 comandos: `ZADD`, `EXPIRE`, `HSET`, `EXPIRE`) num único `EVAL` [verificar como o Upstash conta `EVAL`: se for 1 comando, isso corta ≈ 75%].
- **`EXPIRE` com menos frequência:** renovar o TTL só a cada N heartbeats (os TTLs são de horas).
- **Pendentes só quando faz sentido:** o mestre só consulta `listPending` quando `settings.requireApproval` estiver ligado.
- **Abas esquecidas:** está na T5.5 (fechar a stream depois de 10 min com a aba escondida). Se a T4.0 indicar risco alto, antecipe essa parte para cá.

**Pronto quando:** uma nova medição mostrar a projeção abaixo de 70%, ou a decisão de pay-as-you-go estiver registrada no Plano.

---

## Ao concluir a FT3

- [ ] Marcar as tarefas no README.
- [ ] Manual: capítulo 16 (Configuração do Sistema, antes Chaves do sistema). Se o texto citar formatos aceitos, atualizar os capítulos 04 (tokens) e 05 (cenários): "o mapa é guardado em WebP, até 4096 px".
