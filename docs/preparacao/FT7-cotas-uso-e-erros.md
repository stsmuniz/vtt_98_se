# FT7 — Cotas, uso e erros

**Quando:** semanas 6 e 7 (11/01 a 24/01/2027) · **Esforço:** ≈ 6 h, mais a T4.8 se ela não tiver entrado na FT3 · **Portão:** B

**Objetivo:**
- nenhuma conta sozinha consegue encher o Blob;
- você vê o consumo dos serviços dentro do app e recebe um alerta antes do limite;
- os erros ficam registrados por tempo suficiente para você vê-los.

**Pré-requisitos:**
- FT3 (T4.2 grava `bytes`; T4.4 tem as chaves);
- FT2 (eventos).

**Ordem:** T4.1 → T4.3 → T5.4 → T4.5 (o job diário da T4.5 também limpa os erros antigos da T5.4).

---

## T4.1 Cotas por conta (P0, 2 h)

- **Migração:** coluna `bytes integer` (anulável) em `tokens`, `scenarios` e `documents`. Em documentos, `bytes` é a soma da miniatura com a versão grande.
- **No upload:** gravar `bytes` com o valor que `storeImage`/`storeImageVariants` passam a devolver (T4.2).
- **Backfill único:** `scripts/backfill-image-bytes.mjs` faz `HEAD` na URL pública de cada imagem do Blob ainda sem `bytes` e grava o `content-length`.
  - É um script com efeito em produção: escrever, revisar, rodar primeiro com `--dry-run`.
  - `HEAD` na URL pública não é chamada da API do Blob, mas confira se conta como operação [verificar].
- **Uso por conta:** `usedBytes(userId)` em `server/utils/storageQuota.ts` soma os `bytes` das **URLs distintas** do Blob nas linhas do usuário. Duplicatas que reaproveitam a mesma URL contam uma vez; `/kit/` e caminhos antigos de `public/` contam zero.
- **Limite:** `STORAGE_QUOTA_MB`, com padrão de 30 [ajustar com os dados do Funil/Uso]. A conferência é feita antes do upload, com o tamanho do arquivo recebido como estimativa.
  - Se passar do limite: **413** com "Seu espaço acabou (30 MB). Apague imagens que você não usa mais.", e `upload_rejected` com `reason = cota`.
  - Acima de 80%: a resposta do upload inclui `quotaWarning`, e o cliente mostra um balão do Joey uma vez por sessão (`quota_warning_shown`).
- **Admin:** o applet de usuários mostra os MB usados de cada conta.
- **Corrida aceita:** dois envios simultâneos a 29,9 MB passam os dois. O estouro é pequeno e não vale um lock.

**Pronto quando:** uma conta de teste com a cota baixada para 1 MB (variável local) receber o aviso aos 80% e a recusa ao passar do limite, e o backfill tiver preenchido `bytes` em produção.

## T4.3 Limites de taxa que faltam (P0, 0,5 h)

`server/utils/rateLimit.ts` já cobre `/join`, `/dice`, `/events`, denúncias e o better-auth. Faltam:

- **Uploads** (`POST`, e `PUT` com arquivo, em tokens, scenarios e documents): `upload:user:<id>`, com no máximo 30 a cada 10 minutos. Quando estourar, `upload_rejected` com `reason = taxa`.
- **`/api/e`:** feito na FT2.
- **`live.post.ts` e `point.post.ts`:** já são exclusivos do dono. **Não** use o limitador do Redis nessas rotas frequentes, porque cada verificação custa 1 comando. Se precisar, use um limitador em memória por instância.

**Pronto quando:** o 31º upload em 10 minutos receber 429 com `Retry-After`.

## T5.4 Captura de erros (P0, 1,5 h)

**Por que uma tabela própria:** os logs de runtime do Hobby duram pouco [verificar a retenção]. O Sentry seria mais um fornecedor recebendo dados, e isso entraria na política de privacidade. Uma tabela pequena resolve.

- **Tabela** `app_errors`, com RLS e numa migração própria:
  - `fingerprint text` (chave primária);
  - `source` (`client` | `server`);
  - `message` (já sanitizada, até 300 caracteres);
  - `route`;
  - `count`;
  - `first_seen`, `last_seen`;
  - `release` (`VERCEL_GIT_COMMIT_SHA`).
  - Sem `user_id`.
- **Cliente:** `app/plugins/error-report.client.ts` encadeia o `vueApp.config.errorHandler` existente, `window.onerror` e `unhandledrejection`, e envia `client_error` por `/api/e`:
  - `fingerprint` = hash curto da mensagem com a primeira linha da pilha;
  - mensagem sanitizada (sem e-mails, URLs e números longos);
  - rota sem query string.
  - O servidor faz upsert em `app_errors` (`count = count + 1`).
- **Servidor:** `server/plugins/error-log.ts`, com `nitroApp.hooks.hook('error', (error, { event }) => ...)`, só para status 5xx. Upsert igual, com no máximo 1 gravação por `fingerprint` por minuto por instância.
- **Admin:** applet "Erros", com a lista ordenada por `last_seen` e as colunas de contagem e release.
- **Retenção:** o job diário (T4.5) apaga linhas com `last_seen` acima de 90 dias.

**Pronto quando:** um erro forçado no cliente e outro no servidor aparecerem no applet com contagem, e um erro repetido 10 vezes ocupar uma linha só, com `count = 10`.

## T4.5 Monitor de uso e job diário com alerta (P0, 2 h)

**Applet "Uso do sistema"** no painel de Administração, servido por `server/api/v1/admin/usage.get.ts`:

| Métrica | Fonte | Limite de referência |
| --- | --- | --- |
| Banco | `pg_database_size(current_database())` e as 5 maiores tabelas | 500 MB |
| Blob, armazenamento | soma de `bytes` das URLs distintas | 1 GB |
| Blob, envios no mês | eventos `upload_completed` (documento = 2 operações) | ~2.000 |
| Eventos gravados no mês e sessões qualificadas | `analytics_events`, `room_sessions` | — |
| Upstash | texto "conferir no console" + data da última medição registrada no README | 500 mil/mês |

O Upstash tem API de gerenciamento [verificar], mas fica fora do escopo por enquanto.

**Job diário** em `server/api/internal/daily.post.ts`:
- exige `Authorization: Bearer ${CRON_SECRET}` (o agendador da Vercel envia esse cabeçalho [verificar para Schedules/Cron]);
- é agendado 1 vez por dia (limite do Hobby), a configurar seguindo a skill `vercel-schedules` na hora de implementar.
- **Tarefas:**
  1. retenção: apagar `analytics_events` e `room_sessions` (pelo `last_tick_at`) com mais de 180 dias e `app_errors` com mais de 90 (prazos prometidos na Política v1.4, seção 10);
  2. alerta: se alguma métrica do applet passar de **70%**, mandar e-mail aos admins pelo `adminMail` (`server/utils/mailer.ts`), no máximo 1 por dia, com a chave de controle no Redis;
  3. no dia 1 de cada mês: a varredura de órfãos (T4.6b, backlog), quando existir.
- Fora de produção, os e-mails vão para o Mailtrap (`MAILTRAP_*`). Confira isso antes de rodar o job localmente.

**Pronto quando:** o applet mostrar os números atuais, e o job rodado à mão (com o segredo) apagar dados antigos de teste e mandar o alerta ao forçar um limite baixo.

## T4.8 Reduzir comandos Redis (se não entrou na FT3)

Ver a especificação na [FT3](FT3-protecoes-de-custo.md). Ela precisa estar pronta antes do teste de carga (T5.6).

---

## Ao concluir a FT7

- [ ] Marcar as tarefas no README.
- [ ] Manual: capítulo 16 (Uso do sistema, Erros); capítulo 10 (conta) sobre o espaço disponível (30 MB) e o aviso.
- [ ] Política de privacidade: conferir que a v1.4 já descreve os relatórios de erro (T7.1).
