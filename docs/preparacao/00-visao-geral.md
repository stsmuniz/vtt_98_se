# VTT 98 SE — Guia Técnico de Preparação (v2) · Visão geral

Versão 2 · 07/12/2026 · Substitui a v1 (06/12/2026). Complementa o "Plano de Ação de 90 Dias" (v2), que fica fora do repositório.

## 0. Como usar este guia

- O guia está dividido em **fases técnicas (FT1 a FT8)** mais um **backlog**. Cada fase é um arquivo desta pasta com objetivo, tarefas, arquivos a mexer e critério de pronto. Faça uma fase por vez, na ordem: cada uma depende das anteriores.
- Os nomes FT1 a FT8 existem para não confundir com as fases do Plano de Ação (Fase 0, 1, 2) nem com as fases do rework da interface (a "Fase 9 — VTT98CE" continua sendo uma decisão separada).
- O andamento fica em [README.md](README.md). Ao concluir uma tarefa, marque-a lá. Se o comportamento visível mudou, atualize também o capítulo do manual (`content/manual/`) e, se for o caso, o `CLAUDE.md`.
- Prioridades: **P0** precisa estar pronto antes do portão da fase; **P1** pode esperar, sem bloquear nada; **P2** é opcional.
- O esforço é estimado em horas de trabalho manual, a mesma régua da v1. Com o Claude Code, o seu tempo vai para especificar, revisar e testar em produção, mas o teste em produção continua sendo seu.
- **[verificar]** marca o que depende de limite externo, de versão de biblioteca ou de comportamento que não deu para confirmar lendo o código.
- Nada aqui é aconselhamento jurídico. Os itens de privacidade são um roteiro para você revisar com fontes confiáveis.

## 1. O que mudou em relação à v1

A v1 foi escrita sem acesso a `server/` e `app/`. O documento também terminava na T2.9: as seções T3 a T8 constavam só do mapa e nunca foram detalhadas. A v2 foi conferida contra o código em 07/12/2026.

### 1.1 O que a v1 pedia e já existe

| Item da v1 | O que existe | Arquivos |
| --- | --- | --- |
| T4.3 Rate limiting | Limite por janela no Upstash (compartilhado entre instâncias), usado em `/join`, `/dice`, `/events`, denúncias e no better-auth; bloqueio progressivo de senha de sala | `server/utils/rateLimit.ts` |
| T1.5 Presença | Presença por sala no Redis, renovada pelo heartbeat da stream SSE a cada 20 s, com lista enviada ao mestre | `server/utils/roomParticipants.ts`, `server/api/rooms/[code]/events.get.ts` |
| T2.6 Regras do nome do jogador | Nome único por sala com sufixo "(2)", caracteres de controle e invisíveis removidos, nome do dono reservado, limite de 30 caracteres, nome lembrado por sala | `roomParticipants.ts`, `app/pages/rooms/[code].vue` |
| T2.6 Aprovação e pedidos | `settings.requireApproval`, aprovar/recusar, teto de 20 pedidos pendentes, pedidos abandonados somem, remoção (kick) | `approve.post.ts`, `kick.post.ts`, `RoomSettingsWindow.vue` |
| T7.5 Denúncia | `POST /api/reports` (sala e imagem, com limite por IP), fila de moderação no painel | `server/api/reports.post.ts`, `app/components/apps/admin/*` |
| T8.2 Painel admin | Usuários, moderação de conteúdo, denúncias, e-mail, avisos, estatísticas e auditoria | `server/api/v1/admin/**`, `app/desktop/adminTools.ts` |
| T7.2 Exclusão de conta | Exige senha (ou login recente para contas só sociais), apaga do Blob as imagens que ninguém mais usa e fecha as salas | `server/utils/auth.ts`, `server/utils/accountCleanup.ts` |
| T7.1 Política e termos | Política v1.3 (04/12/2026) com login social e exclusão de dados; termos publicados | `app/pages/privacidade.vue`, `app/pages/termos.vue` |
| T7.3 Uploads | Formato identificado pelo conteúdo (sharp), sem SVG, teto de pixels, CSP `img-src` restrita, lista de URLs aceitas nos tokens | `server/utils/imageStorage.ts`, `server/utils/imageUrls.ts`, `nuxt.config.ts` |
| T6.1 Domínio | Apex `vtt98se.com.br` redireciona para `www`; `trustedOrigins` cobre os domínios da Vercel | `server/utils/auth.ts` |

### 1.2 Onde a v1 não batia com o código

- **Não existe tabela `assets`.** As imagens são colunas `image` (URL do Blob) em `tokens`, `scenarios` e `documents`. Também não existem "usuário de sistema" nem "sala modelo".
- **A sala tem uma cena por vez.** O que fica salvo é `rooms.snapshot`, a cópia de uma cena, e o mestre troca de cena por Inserir > Cena…. Uma sala com "3 cenas" significa 3 cenas na biblioteca do mestre e uma delas ativa.
- **Não existe "nota do mestre".** Na v2, a explicação para o mestre vira um Documento (imagem) colocado na mesa.
- O dono da sala está em `rooms.user_id` (a coluna `owner_id` não existe). Os IDs de sala são `serial` inteiros e o `code` é o que aparece na URL.
- **`/rooms/**` usa `ssr: false`.** Os robôs de pré-visualização (WhatsApp, Discord) recebem a casca SPA com as metatags genéricas do site, o que muda a forma de fazer o card de convite (T3.1).
- **`og:image` é relativo** (`/assets/screenshots/compartilhamento.jpg`) em `nuxt.config.ts` e em `blog/[slug].vue`. Vários robôs exigem URL absoluta. É um bug atual, corrigido na FT1.
- **Excluir ou substituir um token, cenário ou documento não apaga o arquivo do Blob** (`deleteOwnedRow` só remove a linha). Os órfãos se acumulam no 1 GB.
- **Cenários não são redimensionados** (`skipResize`) e mantêm o formato original: um mapa pode ocupar até ~4,5 MB, o teto do corpo da Vercel. Tokens são reduzidos a 500 px mas continuam em PNG. Documentos já são WebP.
- **As rotas de upload não têm limite de taxa.**
- **O repositório `stsmuniz/vtt_98_se` é público.** Artefatos e logs de GitHub Actions dele seriam visíveis, o que muda o desenho do backup (T5.3). O `.env` nunca foi commitado (conferido com `git log --all -- .env`).
- Não há sitemap, o `robots.txt` libera tudo, e `/rooms` e `/dashboard` não têm `noindex`.
- A página Apoie já pede doações por Pix. A questão do plano Hobby (uso não comercial) é atual, não futura: veja o Plano de Ação.
- O canvas ignora toque com dois dedos (`Stage.vue` sai do pan quando há mais de um toque) e por isso **não há zoom por pinça no celular**, só pelos botões de zoom.

### 1.3 Decisões de desenho da v2

1. **Sessões qualificadas medidas no heartbeat da stream SSE do mestre** (T1.5). A presença já existe no Redis, e o heartbeat do mestre já lê a lista a cada 20 s. Isso dispensa endpoint de ping, invocações extras e comandos Redis extras.
2. **Kit Inicial como arquivos estáticos em `public/kit/`** (T2.1). Não consome Blob nem cota, não sofre operações e não é apagado pela limpeza de conta, porque `isOwnBlobUrl` só considera URLs do Blob. Basta acrescentar `/kit/` aos prefixos aceitos em `imageUrls.ts`.
3. **Sala de Exemplo como modelo JSON versionado no repositório** (T2.2). Você monta as cenas no editor e exporta com um script. A clonagem roda em transação, copiando linhas para a biblioteca do usuário.
4. **Painel "Funil" como applet de Administração** (T1.6), ao lado de Estatísticas, em vez de consultas soltas no editor SQL do Supabase (que continuam no guia como reserva).
5. **Chaves gerais no Redis com botão no painel** (T4.4): efeito em segundos e registro na auditoria. Uma variável de ambiente sobrepõe a chave para o caso de o próprio Upstash estar fora.
6. **Backup num repositório privado separado**, cifrado com `age`, com teste de restauração no Postgres local do `docker-compose.yml` (T5.3).
7. **Novo risco quantificado: comandos do Upstash** (seção 2.1). A v1 deixou esse item como "[verificar]", e ele pode ser o primeiro limite atingido.
8. **Card de convite por hook `render:html`** do Nitro (T3.1), porque a rota da sala é SPA.
9. **A sala de demonstração passa a P1**, condicionada às medições de consumo. Cada visitante mantém uma stream SSE aberta e gasta comandos Redis por hora. O vídeo curto da landing (T6.3) cumpre o papel de "ver funcionando" sem custo de execução.
10. **Política de privacidade atualizada junto com a medição** (T7.1 entra na FT2): a coleta começa no deploy da FT2.

## 2. Limites dos planos gratuitos

Valores da v1, conferidos com a documentação quando possível. **Confirme sempre nas abas de uso (Usage) de cada serviço**, porque mudam. A coluna "Como acompanhar" diz onde o próprio app passa a mostrar o número.

| Serviço | Recurso | Limite gratuito | Impacto | Como acompanhar |
| --- | --- | --- | --- | --- |
| Vercel Blob (Hobby) | Armazenamento | 1 GB [verificar] | Mapas, tokens, documentos | Admin > Uso (soma de `bytes`, FT7) |
| Vercel Blob (Hobby) | Operações avançadas (`put`, `copy`, `list`) | 2.000/mês [verificar] | Cada upload = 1 `put`; documento = 2 | Admin > Uso (eventos `upload_completed`) |
| Vercel Blob (Hobby) | Operações simples | 10.000/mês [verificar] | `head`/leituras pela API | Aba Usage |
| Vercel Blob (Hobby) | Transferência | 10 GB/mês [verificar] | Download das imagens pelos jogadores | Aba Usage |
| Vercel Blob (Hobby) | Ao exceder | Store bloqueado até o fim do ciclo [verificar] | Todas as imagens de todas as salas quebram | Chave geral de uploads (T4.4) |
| Vercel Functions | CPU ativa | 4 h/mês [verificar] | sharp, rotas | Aba Usage |
| Vercel Functions | Memória provisionada | 360 GB-h/mês [verificar] | Streams SSE abertas (ver 2.2) | Aba Usage + T5.6 |
| Vercel Functions | Invocações | 1 milhão/mês [verificar] | Reconexão SSE a cada duração máxima, POSTs | Aba Usage |
| Vercel Functions | Duração máxima | Conferir com `vercel inspect <url> --json` | Define a cadência de reconexão SSE | T4.0 |
| Vercel Cron/Schedules (Hobby) | Frequência | 1 vez por dia [verificar] | Jobs diários apenas; health check a cada 5 min vai para monitor externo | — |
| Vercel Runtime Logs (Hobby) | Retenção | Curta (cerca de 1 h) [verificar] | Erros somem antes de você ver | Tabela própria de erros (T5.4) |
| Vercel Web Analytics | Eventos | Sem eventos personalizados no Hobby | Por isso a medição própria (FT2) | — |
| Vercel Hobby | Termos | Uso não comercial | A página Apoie já pede Pix: ler as Fair Use Guidelines | Plano de Ação, decisões |
| Supabase Free | Banco | 500 MB | Eventos e dados | Admin > Uso (`pg_database_size`) |
| Supabase Free | Backups | Não incluídos para download [verificar] | Backup próprio (T5.3) | Ritual de segunda |
| Supabase Free | Pausa | Após 7 dias sem atividade | Health check (T5.1/T5.2) mantém ativo | Monitor |
| Upstash Redis Free | Comandos | 500 mil/mês [verificar no console] | Presença, rate limit, pub/sub, rascunho ao vivo | Console Upstash + T4.0/T5.6 |
| Upstash Redis Free | Dados | 256 MB [verificar] | Folgado | Console |

### 2.1 Risco que a v1 não viu: comandos do Upstash

Estimativa a partir do código atual, para confirmar na T4.0. A cada heartbeat (20 s), cada stream aberta faz `ZADD`+`EXPIRE` (`touchStream`) e `HSET`+`EXPIRE` (`touchPresence`), cerca de 4 comandos. A stream do mestre faz também `HGETALL` da presença e dos pedidos pendentes, cerca de 6 no total.

- Por hora: jogador ≈ 720 comandos; mestre ≈ 1.080.
- Sessão de 3 h com mestre + 5 jogadores: 3 × (1.080 + 5 × 720) ≈ **14 mil comandos**. A isso somam-se rate limit (1 `EVAL` por reconexão SSE, `/join` e `/dice`), rascunho ao vivo (`SET` + `PUBLISH` por edição do mestre), rolagens e entregas do pub/sub.
- Com ~15 mil por sessão, 500 mil/mês dão **~33 sessões por mês**. A meta de 8 a 12 mestres ativos (2+ sessões a cada 14 dias) significa 40 a 60 sessões por mês: **estoura**.
- Respostas, em ordem: medir (T4.0, FT1); reduzir comandos (T4.8, puxada para a FT3 se a medição confirmar); fechar a stream de abas escondidas (T5.5). Se nada disso bastar, o pay-as-you-go do Upstash custa cerca de US$ 0,20 por 100 mil comandos [verificar], ou seja, poucos dólares por mês. É uma decisão do Plano de Ação.
- **Correção de 07/12/2026:** o preço do pay-as-you-go foi confirmado na página do Upstash: US$ 0,20 por 100 mil comandos, com os primeiros 500 mil grátis. 60 a 100 sessões por mês (~0,9 a 1,5 milhão de comandos) custam **cerca de US$ 1 a 2 por mês**. O risco é ter de cadastrar cartão com teto de gasto, não um bloqueio de produto. Inverte a ordem: ligar o pay-as-you-go com teto e otimizar (T4.8) só se o custo crescer. A troca de infraestrutura está em estudo em [estudo-infra-aws.md](estudo-infra-aws.md).
- O número exato depende de como o Upstash conta scripts (`EVAL`) e mensagens do pub/sub. Meça antes de otimizar.

### 2.2 SSE e memória provisionada na Vercel

Uma stream SSE mantém uma função em execução até a duração máxima. Depois disso o `EventSource` reconecta, ao custo de 1 invocação, 1 consulta da sala e 1 `EVAL` de rate limit. Com Fluid Compute, requisições simultâneas compartilham instâncias, e a memória provisionada é cobrada pelo tempo de vida da instância. Na prática, o custo é ≈ (horas por mês com pelo menos uma stream aberta numa instância) × (memória da função). Com 2 GB [verificar com `vercel inspect`], 360 GB-h ≈ 180 h por mês de instância viva. Não suponha: meça na T4.0 e na T5.6. Se a projeção para 60 sessões por mês passar de 70%, o plano B da v1 continua valendo: mover o tempo real para o Supabase Realtime (Broadcast) ou equivalente. Antes disso, cabe olhar o suporte nativo a WebSockets nas Functions da Vercel (Fluid Compute), que mudou desde que a SSE foi adotada [verificar].

### 2.3 Capacidade estimada

- **Armazenamento:** com WebP (T4.2) e limpeza de órfãos (T4.6), uma conta típica fica bem abaixo de 30 MB. A cota de 30 MB por conta (T4.1) põe ~23 contas no teto antes de 700 MB, e o uso real será bem menor. O Kit Inicial e a Sala de Exemplo não consomem Blob.
- **Operações avançadas:** com 20% de folga, ≈ 1.600 envios por mês.
- **Banco:** um evento ocupa algumas centenas de bytes com índices; 100 mil eventos ≈ 50 MB. A retenção de 180 dias (FT7) mantém tudo longe de 500 MB.
- **Upstash:** é o gargalo provável (2.1).

## 3. Convenções que valem para todas as fases

- **Banco:** toda tabela nova em `public` tem `.enableRLS()`. Mantenha `server/db/schema.cjs` em sincronia à mão. Gere a migração com `npx drizzle-kit generate --config drizzle.config.ts` e aplique na ordem **Postgres local → Supabase (`DATABASE_URL= npx drizzle-kit migrate --config drizzle.config.ts`) → deploy**. Fazer deploy antes de migrar derruba com 500 as consultas que usam as colunas novas. Confira em `drizzle.__drizzle_migrations` no Supabase.
- **Contas:** toda tabela nova com `user_id` recebe `ON DELETE CASCADE`, ou `SET NULL` quando o dado deve sobreviver anonimizado (métricas). Confira o efeito na exclusão de conta (T7.2).
- **Medição:** nunca grave e-mail, nome, IP ou texto livre em `props`; só identificadores, números e valores de listas fixas. Prefira eventos de servidor, que não são bloqueados por extensões.
- **Admin:** rotas novas em `server/api/v1/admin/**` chamam `requireAdmin(event)`, e as que alteram algo chamam `logAdminAction(...)`. Applets novos entram em `app/desktop/adminTools.ts`, e o capítulo `16-administracao.md` é atualizado.
- **Interface:** siga as regras do `CLAUDE.md`: menus como dados, `useDialog` em vez de `alert`, só `var(--fs-*)` para fonte, textos em português. Uma janela nova ganha capítulo/seção no manual e uma entrada em `HELP_TOPIC_BY_*` (`app/layouts/desktop.vue`).
- **Jobs agendados:** um único endpoint diário, `server/api/internal/daily.post.ts`, protegido por `CRON_SECRET` e disparado pelo agendador da Vercel (Schedules ou Cron legado, 1×/dia no Hobby [verificar a sintaxe atual]). As tarefas diárias entram nele: retenção, alerta de uso, varredura de órfãos e reset da demo.
- **Scripts com efeito colateral** (backfill, envio de e-mail, alterações em produção): escreva no scratchpad, revise e só então rode. O `.env` tem credenciais reais do SendPulse; fora de produção, `MAILTRAP_*` desvia os e-mails.
- **Sem lint e sem testes automatizados no repositório:** o critério de pronto de cada tarefa é um roteiro manual (ou um script puppeteer em `C:\Users\stsmu\Documents\_fonttmp\tools`, fora do repositório).

## 4. Mapa de tarefas e fases

Situação: **Novo** = não existe nada; **Adaptado** = a v1 pedia, mas o desenho mudou; **Reduzido** = já existe em parte; **Conferência** = já existe, só verificar.

| Fase | ID | Tarefa | Prior. | Esforço | Situação |
| --- | --- | --- | --- | --- | --- |
| FT1 | T5.3 | Backup do banco (repositório privado, cifrado, restauração testada) | P0 | 2 h | Adaptado |
| FT1 | T5.1 | Health check | P0 | 0,5 h | Novo |
| FT1 | T5.2 | Monitor de disponibilidade | P0 | 0,5 h | Novo |
| FT1 | T3.2 | `noindex` nas áreas privadas + `og:image` absoluto | P0 | 0,5 h | Adaptado |
| FT1 | T6.1 | Domínios: conferência | P0 | 0,25 h | Conferência |
| FT1 | T7.4 | Varredura de segredos no histórico (repositório público) | P0 | 0,5 h | Reduzido |
| FT1 | T4.0 | Linha de base de consumo | P0 | 0,5 h | Novo |
| FT2 | T1.1 | Tabelas de medição | P0 | 1 h | Adaptado |
| FT2 | T1.3 | Helper de cliente, endpoint e `trackServer` | P0 | 1 h | Adaptado |
| FT2 | T1.2 | Catálogo de eventos e instrumentação mínima | P0 | 2 h | Adaptado |
| FT2 | T1.4 | Atribuição de primeiro toque (UTM) | P0 | 1,5 h | Adaptado |
| FT2 | T1.5 | Sessões qualificadas (heartbeat do mestre) | P0 | 1,5 h | Adaptado |
| FT2 | T1.6 | Applet "Funil" no painel de Administração | P0 | 1,5 h | Adaptado |
| FT2 | T7.1 | Política v1.4 e termos (publicar junto com a medição) | P0 | 1 h | Reduzido |
| FT3 | T4.6a | Apagar o arquivo do Blob ao excluir ou substituir | P0 | 1 h | Novo |
| FT3 | T4.2 | Pipeline WebP (cenários e tokens) | P0 | 1 h | Reduzido |
| FT3 | T4.4 | Chaves gerais (kill switch) | P0 | 1,5 h | Adaptado |
| FT3/FT7 | T4.8 | Reduzir comandos Redis por participante | P0 se T4.0 indicar | 1,5 h | Novo |
| FT4 | T2.1 | Kit Inicial estático e créditos | P0 | 1,5 h | Adaptado |
| FT4 | T2.2 | Sala de Exemplo (modelo + clonagem) | P0 | 3 h | Adaptado |
| FT4 | T2.3 | Gatilho, idempotência e restauração | P0 | 1 h | Adaptado |
| FT4 | — | Teste de aceitação do Portão A | P0 | 1 h | — |
| FT5 | T3.1 | Card de convite da sala | P0 | 1,5 h | Adaptado |
| FT5 | T3.3 | Janela "Convidar jogadores" | P0 | 1,5 h | Reduzido |
| FT5 | T3.4 | Rodapé do jogador com UTM | P0 | 0,5 h | Novo |
| FT5 | T3.5 | Teste dos cards | P0 | 0,5 h | Novo |
| FT5 | T6.2 | Sitemap, robots, canonical e Search Console | P0 | 1 h | Novo |
| FT6 | T2.4 | Janela "Bem-vindo ao VTT 98 SE" (primeiros passos) | P0 | 2,5 h | Adaptado |
| FT6 | T2.5 | Estados vazios nas pastas | P0 | 1 h | Adaptado |
| FT6 | T2.6 | Jogador no celular (auditoria + correções que bloqueiam) | P0 | 3 h | Reduzido |
| FT7 | T4.1 | Cotas por conta | P0 | 2 h | Adaptado |
| FT7 | T4.3 | Limites de taxa que faltam (uploads) | P0 | 0,5 h | Reduzido |
| FT7 | T4.5 | Monitor de uso + job diário com alerta | P0 | 2 h | Adaptado |
| FT7 | T5.4 | Captura de erros | P0 | 1,5 h | Adaptado |
| FT8 | T5.5 | Resiliência do tempo real | P0 | 2 h | Adaptado |
| FT8 | T5.6 | Teste de carga e consumo | P0 | 1,5 h | Adaptado |
| FT8 | T7.2 | Exclusão de conta: cobertura das tabelas novas | P0 | 0,5 h | Conferência |
| FT8 | T7.3 | Revisão de uploads após FT3/FT7 | P0 | 0,5 h | Conferência |
| FT8 | — | Checklist do Portão B | P0 | 0,5 h | — |
| Backlog | T2.7 | Sala de demonstração pública | P1 (condicional) | 2 h | Adaptado |
| Backlog | T2.8 | Tour opcional do Joey | P1 (condicional) | 4 h | — |
| Backlog | T2.9 | Mestre sem cadastro | P2 | 4 h | — |
| Backlog | T3.6 | Imagem de compartilhamento por post | P1 | 1 h | — |
| Backlog | T4.6b | Varredura mensal de órfãos | P1 | 1 h | Novo |
| Backlog | T4.7 | Janela "Propriedades de Disco" | P1 | 2 h | — |
| Backlog | T6.3 | Landing: vídeo, como funciona, FAQ | P1 | 2 h | — |
| Backlog | T6.4 | Ferramentas sem login (rolador público) | P2 | 4 h | — |
| Backlog | T8.1 | Janela "Enviar comentários" | P1 | 2 h | — |
| — | T7.5 | Denúncia de conteúdo | — | — | **Já existe** |
| — | T8.2 | Painel admin mínimo | — | — | **Já existe** (applets novos entram em T1.6, T4.4, T4.5, T5.4) |

**Totais:** Portão A (FT1 a FT4) ≈ 24 h, mais 1,5 h se a T4.8 for puxada. Portão B (FT5 a FT8) ≈ 22,5 h. Backlog ≈ 22 h.

**Dependências principais:** FT2 depende do backup da FT1 (primeira migração nova). T1.5 depende de T1.1 e T1.3. T2.2 depende de T2.1. T2.4 depende de T2.3 (tabela `user_onboarding`). T4.1 depende de T4.2 (tamanhos gravados). T4.5 depende de T4.1. T5.6 só faz sentido depois de T5.5 e T4.8.

## 5. Portões

### Portão A: convidar os 5 primeiros mestres, com você acompanhando ao vivo

Requisito: FT1 a FT4 concluídas e o roteiro abaixo aprovado em produção.

1. Abrir `https://www.vtt98se.com.br/?utm_source=teste&utm_medium=manual&utm_campaign=portao-a` numa janela anônima e criar conta por e-mail. Repetir com login do Google em outra janela anônima. Resultado esperado: as duas contas aparecem em `user_acquisition` com a UTM e geram `signup_completed`.
2. Na primeira visita à área de trabalho (abrindo duas abas ao mesmo tempo), é criada **uma** Sala de Exemplo.
3. Abrir a Sala de Exemplo, trocar de cena, mover um token, rolar um dado e salvar. Os eventos correspondentes aparecem.
4. Copiar o link e abri-lo num celular Android (Chrome) como jogador: entrar e ver o mapa em menos de 15 s.
5. Manter mestre + 1 jogador conectados por 31 minutos: `room_sessions.qualified_at` é preenchido e o applet Funil mostra a sessão.
6. Desligar a chave de uploads no painel: um envio em outro navegador recebe a mensagem clara em até 30 s. Religar restaura.
7. O backup da semana é baixado, decifrado e restaurado no Postgres local.
8. O monitor de disponibilidade está verde e alerta quando o health check falha (teste com uma URL errada).
9. A política v1.4 está publicada.

### Portão B: divulgação pública em grupos, redes e comunidades

Requisito: FT5 a FT8 concluídas, **teste de carga com a projeção para 60 sessões/mês abaixo de 70% de todos os limites** (ou mitigação decidida e registrada) e o checklist da FT8 aprovado.
