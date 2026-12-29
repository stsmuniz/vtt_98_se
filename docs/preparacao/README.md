# Preparação para o lançamento: andamento

Guia técnico (v2, 07/12/2026) dividido em fases. Comece pela [visão geral](00-visao-geral.md): ela traz o que mudou em relação à v1, os limites dos planos gratuitos, as convenções, o mapa de tarefas e os critérios dos portões.

| Fase | Arquivo | Semanas | Portão | Situação |
| --- | --- | --- | --- | --- |
| FT1 | [Rede de segurança](FT1-rede-de-seguranca.md) | 1 (07/12 a 13/12) | A | 🟨 em andamento |
| FT2 | [Medição e funil](FT2-medicao.md) | 1 a 2 (até 20/12) | A | 🟨 em andamento |
| FT3 | [Proteções de custo](FT3-protecoes-de-custo.md) | 2 (14/12 a 20/12) | A | 🟨 em andamento |
| FT4 | [Kit Inicial e Sala de Exemplo](FT4-sala-de-exemplo.md) | 3 (21/12 a 27/12, margem até 03/01) | A | ⬜ não iniciada |
| **Portão A** | Roteiro na seção 5 da visão geral | fim da semana 3 | — | ⬜ |
| FT5 | [Convites e descoberta](FT5-convites-e-descoberta.md) | 4 a 5 | B | ⬜ não iniciada |
| FT6 | [Primeiros passos e celular](FT6-primeiros-passos-e-celular.md) | 5 a 6 | B | ⬜ não iniciada |
| FT7 | [Cotas, uso e erros](FT7-cotas-uso-e-erros.md) | 6 a 7 | B | ⬜ não iniciada |
| FT8 | [Resiliência e prova de carga](FT8-resiliencia-e-carga.md) | 7 a 8 (até 31/01/2027) | B | ⬜ não iniciada |
| **Portão B** | Checklist no fim da FT8 | fim da semana 8 | — | ⬜ |
| — | [Backlog](backlog.md) | 9 em diante | — | escolher pelos dados |

Legenda: ⬜ não iniciada · 🟨 em andamento · ✅ concluída · ⏸ pausada.

**Estudo em aberto:** [infraestrutura na AWS](estudo-infra-aws.md) (07/12/2026). Compara ficar na Vercel, o Lightsail e a AWS com serviços dedicados, e avalia Socket.IO no lugar de SSE + Redis. Ainda sem decisão; a escolha pode mudar várias tarefas das FT1 a FT8 (seção 7 do estudo).

## Tarefas

### FT1 — Rede de segurança
- [x] T7.4 Varredura de segredos — 07/12/2026: gitleaks 8.30.1 em todas as refs (86 commits), sem achados; secret scanning e push protection ativos no GitHub, 0 alertas
- [x] T5.1 Health check — 07/12/2026: local ok (200 com o Postgres ligado; 503 com ele parado; volta a 200 sozinho ao religar); produção `200 {"ok":true,"db":"ok"}` com `no-store`, `noindex` e os cabeçalhos de segurança
- [x] T5.2 Monitor de disponibilidade — 07/12/2026: UptimeRobot Free, monitores de palavra-chave em `/api/health` (`"ok":true`) e HTTP na home, a cada 5 min; alerta por e-mail testado com URL errada
- [x] T5.3 Backup do banco (repositório privado `vtt98se-ops`, restauração testada) — 07/12/2026: backup semanal em `stsmuniz/vtt98se-ops`; restauração num `postgres:17` descartável com as 16 contagens iguais às da produção. Chave privada do `age`: com o dono (gerenciador de senhas + cópia offline), nunca no GitHub
- [x] T3.2 `noindex` + `og:image` absoluto — 07/12/2026: em produção, `X-Robots-Tag` + CSP/X-Frame-Options em `/rooms/*` e `/dashboard`, home indexável, `og:image` absoluto (200, image/jpeg); Sharing Debugger mostra a imagem (`og:url` ficou para a T6.2)
- [x] T6.1 Domínios: conferência — 07/12/2026: `vtt-98-se.vercel.app` (com o caminho), `http://` e o apex respondem 308 para `https://www.vtt98se.com.br`; só o `www` responde 200. Nada a configurar
- [ ] T4.0 Linha de base de consumo (decisão sobre a T4.8 registrada abaixo) — passo 1 feito em 07/12/2026: função única, 2048 MB, 300 s, iad1 (detalhes e a questão da região na FT1); falta a sessão real

### FT2 — Medição e funil
- [x] T1.1 Tabelas de medição — 08/12/2026: migração `0008_analytics` (`analytics_events`, `user_acquisition`, `room_sessions`, com RLS) aplicada no local e no Supabase; insert/delete revertido nos dois, conferindo o SET NULL/CASCADE das FKs
- [x] T1.3 Helper, endpoint e `trackServer` — 08/12/2026: `lib/analyticsEvents.ts`, `app/utils/track.ts`, `/api/e` e `server/utils/analytics.ts` (com `waitUntil` do `@vercel/functions`). Local: lote válido 204, tipo inventado/tipo de servidor/chave extra descartados, valor cortado em 80, outra origem 403, corpo > 16 KB 413; `sendBeacon` de um Chrome real passou pelo `origin.ts`. O `trackServer` é conferido na T1.2, quando ganhar o primeiro uso
- [ ] T1.2 Catálogo e instrumentação mínima — 08/12/2026: instrumentada e testada no local (`room_created`, `invite_link_copied`, `guest_joined`, `dice_rolled`, `table_activity`, `upload_completed`/`upload_rejected`); falta conferir em produção, no deploy da FT2. `signup_completed` e `session_qualified` vêm com a T1.4 e a T1.5; os da sala de exemplo, com a FT4
- [ ] T1.4 Primeiro toque (UTM) — 08/12/2026: cookie `vtt98_ft` (`app/plugins/first-touch.client.ts`, `lib/firstTouch.ts`) + `databaseHooks.user.create.after` (`server/utils/acquisition.ts`). Local: cadastro por e-mail com UTM pelo navegador grava `user_acquisition` e `signup_completed`; sem cookie ou com cookie corrompido o cadastro segue; segunda visita não sobrescreve. Falta conferir em produção, inclusive com o login do Google
- [ ] T1.5 Sessões qualificadas — 08/12/2026: `server/utils/roomSessions.ts` + heartbeat do dono em `events.get.ts`. Local (quórum de 2 min, ~3,5 min de teste): mestre + convidado com 2 abas do mestre contou 4 min (sem dobrar), qualificou uma vez e gerou 1 `session_qualified`; mestre sozinho ficou com 0 min; uma sessão por sala. Falta a conferência de 31 min em produção
- [ ] T1.6 Applet Funil — 08/12/2026: `/api/v1/admin/funnel` + `AdminFunnelApp.vue` (Administração > Funil), manual cap. 16. Local: com dados semeados, todos os números bateram com o esperado, com e sem contas internas; 403 para não-admin; CSV gerado certo. Falta você conferir em produção e abrir o CSV numa planilha
- [x] T7.1 Política v1.4 (no mesmo deploy) — 08/12/2026: política v1.4 + aviso de medição com recusa (opção A, legítimo interesse; LIA em `lia-medicao.md`), SendPulse na lista de prestadores. Publicada em 08/12/2026 no mesmo deploy da medição (`/privacidade` mostra a v1.4). Revisão jurídica recomendada antes do lançamento

### FT3 — Proteções de custo
- [x] T4.6a Apagar arquivo ao excluir/substituir — 08/12/2026: `releaseImages` em `deleteOwnedRow` e no PUT com arquivo novo. Local, com o Blob real: duplicata mantém o arquivo, a última cópia apaga, substituir apaga a antiga, PUT sem arquivo ou sem sessão não apaga nada. Varredura única (`scripts/blob-orphans.mjs`): 16 órfãos antigos (1,1 MB) apagados, 30 arquivos em uso, 0 URLs sem arquivo
- [x] T4.2 Pipeline WebP — 08/12/2026: perfis `token` (500 px; WebP q90 ou sem perdas, o menor) e `scenario` (4096 px, q85) em `storeImage`; GIF animado vira WebP animado. Local: mapa 5000×5000 de 2,5 MB virou WebP 4096 de 345 KB; token com alfa mantém a transparência; arte em pixels sai idêntica; GIF de 3 quadros vira WebP de 3 quadros; `upload_completed` com `bytes_in`/`bytes_out`
- [x] T4.4 Chaves gerais — 08/12/2026: `server/utils/featureFlags.ts` (hash `flags` no Redis, cache de 30 s, `FLAG_<CHAVE>=off` no ambiente) + applet Administração > Chaves do sistema (trocado em 08/12/2026 pela janela Configuração do Sistema, estilo msconfig: abas Geral, Inicializar e Serviços). Local: as 5 chaves recusam/ignoram e voltam ao religar; auditoria registra; mudança de outra instância vale em ~30 s; `FLAG_UPLOADS=off` vence o Redis; 403 para não-admin
- [ ] T4.8 Reduzir comandos Redis (só se a T4.0 indicar; senão, na FT7)

### FT4 — Kit Inicial e Sala de Exemplo
- [ ] T2.1 Kit Inicial estático e créditos — 08/12/2026: código pronto: manifesto `lib/starterKit.ts` (licenças CC0, CC BY 3.0/4.0 ou própria; `sources` registra material de terceiros com link e data do download), `/kit/` aceito em `imageUrls.ts`, seção "Kit Inicial" nos créditos do `about` (gerada do manifesto, some enquanto ele está vazio) e `scripts/check-kit.mjs` (testado com itens temporários: tamanho errado, PNG com extensão .webp, arquivo ausente, id repetido, licença sem origem e arquivo fora do manifesto). Falta a arte: 3 mapas, 10 tokens e 4 documentos, e `node scripts/check-kit.mjs --strict` passar
- [ ] T2.2 Sala de Exemplo (modelo + clonagem) — 08/12/2026: código pronto: `scripts/import-kit.mjs`, `scripts/export-sample-room.mjs` e `cloneSampleRoom` (`server/utils/sampleRoom.ts`). Local, com arte e manifesto temporários: importar duas vezes não duplica; a exportação recusa imagem fora do kit e iniciativa sem token na cena ativa (sem gravar nada); 20 clonagens seguidas, 11 a 42 ms cada, sem nenhuma chamada ao Blob, todas as referências (cenário, tokens, documentos) apontando para linhas do próprio dono; excluir um token do kit de uma conta não afeta a outra nem o arquivo; visitante entra na sala clonada e recebe as 3 imagens `/kit/`. Falta montar e exportar o modelo de verdade (depende da arte da T2.1) e abrir uma cópia no navegador (< 3 s, 3 cenas em Inserir > Cena…)
- [ ] T2.3 Gatilho, idempotência e restauração — 08/12/2026: migração `0009_sample_room_onboarding` (`user_onboarding`, com RLS) aplicada no local e no Supabase (08/12/2026, conferida em `drizzle.__drizzle_migrations`); `GET /api/v1/onboarding`, `POST /api/v1/onboarding/sample-room`, `composables/useSampleRoom.ts` (gatilho no desktop, só em `/dashboard*`) e Salas > Arquivo > Restaurar Sala de Exemplo; manual cap. 07. Local, com modelo temporário: duas requisições `auto` simultâneas criaram **uma** sala (a outra respondeu `created: false` com o mesmo código); excluir a sala não a recriou; Restaurar criou cópias novas e a 6ª na hora deu 429; eventos `sample_room_created` (auto/restore), `room_created` com `from_sample` e um só `sample_room_opened` para duas conexões do dono (nenhum para uma cópia antiga). No navegador: cadastro novo > área de trabalho > caixa "Preparamos uma Sala de Exemplo..." > Abrir entra na sala com mapa, tokens e documento, e as 3 cenas em Inserir > Cena...; Restaurar mostra o 429 e, liberado, cria a sala e atualiza a pasta. Falta o modelo de verdade (T2.1/T2.2)
- [ ] Teste de aceitação do Portão A — ensaio em produção em 08/12/2026 (não vale como o teste, que exige a FT1 a FT4 concluídas): passo 1 só com e-mail (link com UTM num contexto isolado, aviso de medição aceito; `user_acquisition` com `teste`/`manual`/`portao-a`, página `/`, `credential`, e `signup_completed` com a mesma UTM); passo 6 (chave de uploads desligada no painel: o primeiro envio já recebeu "O envio de imagens está pausado temporariamente", sem arquivo no Blob, com `upload_rejected` `reason: chave`; religada, o mesmo envio passou com `upload_completed`); passo 9 (`/privacidade` mostra a v1.4 vigente desde 08/12/2026). Passos 7 e 8 já feitos em 07/12 (T5.3 e T5.2). A área de trabalho não ofereceu a Sala de Exemplo (`available: false`, sem modelo), como esperado. Conta de teste, token, arquivo no Blob e eventos apagados no fim. Faltam: 1 com Google, 2 a 5 (dependem do modelo da Sala de Exemplo) e o roteiro completo

### FT5 — Convites e descoberta
- [ ] T3.1 Card de convite
- [ ] T3.3 Janela Convidar jogadores
- [ ] T3.4 Rodapé do jogador com UTM
- [ ] T3.5 Teste dos cards
- [ ] T6.2 Sitemap, robots, canonical, Search Console

### FT6 — Primeiros passos e celular
- [ ] T2.6 Jogador no celular (lista de pendências registrada abaixo)
- [ ] T2.5 Estados vazios
- [ ] T2.4 Janela Bem-vindo

### FT7 — Cotas, uso e erros
- [ ] T4.1 Cotas por conta
- [ ] T4.3 Limites de taxa que faltam
- [ ] T5.4 Captura de erros
- [ ] T4.5 Monitor de uso + job diário
- [ ] T4.8 (se não entrou na FT3)

### FT8 — Resiliência e prova de carga
- [ ] T5.5 Resiliência do tempo real
- [ ] T5.6 Teste de carga e consumo
- [ ] T7.2 Exclusão de conta: cobertura
- [ ] T7.3 Revisão de uploads
- [ ] Checklist do Portão B

## Como trabalhar uma fase com o Claude Code

1. Abra uma sessão nova e peça, por exemplo: *"Vamos implementar a FT1 conforme `docs/preparacao/FT1-rede-de-seguranca.md`. Comece pela T7.4."*
2. Uma tarefa por vez. Para cada uma: implementar → testar localmente (Postgres do `docker-compose.yml`) → conferir o critério de pronto → marcar aqui.
3. **Migrações:** primeiro o local, depois o Supabase (`DATABASE_URL= npx drizzle-kit migrate --config drizzle.config.ts`) e só então o deploy (push em `main`).
4. O critério de pronto em produção é você quem confere. Anote aqui o que foi testado e quando.
5. Se o código divergir do que a fase descreve (o guia foi escrito em 07/12/2026), vale o código: corrija a fase.

## Medições (T4.0, T5.6 e rituais)

| Data | Tipo | Participantes × horas | Upstash (comandos) | Vercel (invocações / GB-h / CPU) | Blob (armaz. / ops) | Banco (MB) | Projeção 60 sessões/mês | Decisão |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | T4.0 linha de base | | | | | | | |

## Decisões técnicas

| Data | Decisão | Motivo |
| --- | --- | --- |
| 07/12/2026 | Kit Inicial como arquivos estáticos em `public/kit/` | Zero Blob e zero cota; nunca é apagado pela limpeza de conta |
| 07/12/2026 | Sessões qualificadas medidas no heartbeat SSE do mestre | A presença já está no Redis; zero invocação ou comando extra |
| 07/12/2026 | Backup num repositório privado separado, cifrado com `age` | O repositório do app é público |
| 07/12/2026 | Sala de demonstração rebaixada para P1 condicional | Cada visitante custa stream SSE + comandos Redis por hora |
| 07/12/2026 | Banco movido para o Supabase em us-east-1 (T5.7, do backlog) | Fica junto da função (iad1) e do Upstash (us-east-1). Cada consulta custava ~45 ms a mais em us-west-2. O projeto antigo fica pausado até 21/12 |

## Pendências do celular (T2.6)

_(o que não bloqueia o jogador vira insumo da Fase 9 do rework, VTT98CE)_

Rodada de 29/12/2026, em Chrome emulado (360×640 e 640×360, toque real via CDP). **Não houve teste em aparelho real** (Android/iOS): por isso T2.6 segue sem tique. Especificação e testes em `.spec/features/mobile` e `test/mobile`.

Feito na Onda 0: aviso de medição em faixa compacta (cobria o botão Entrar), classes `is-touch`/`is-mobile`, viewport e área segura, janelas que sempre cabem e reajustam ao girar, último nome lembrado e teclado não abre sozinho, pinça e pan de dois dedos no mapa e no visualizador, gesto cancelado não deixa nada preso, duplo toque abre documento, pressão longa abre o menu do token, âncoras de 24 px, rolador com controles de 40 px, reconexão (segundo plano, rede, 45 s de silêncio).

Falta para fechar T2.6:
- Rodar a lista da T-028 em Chrome/Android e Safari/iOS (diálogo de nome com teclado real, pinça, pan, documento, rolador, volta do segundo plano, mapa de 4096 px) e medir o tempo até o mapa em 4G com um build de produção (`MOBILE_4G=1`).
- Teclado do iOS (`visualViewport`), zoom da escala de interface em `canvasPoint`/`dragBarTo` (T-005) e salvar pendências ao ocultar a aba (decisão de produto).
- T-015 (resto): barras de atributo de 28 px com − e + visíveis, selos de status por toque, alça de escala da cena; T-016 (barra de ações da seleção) e T-004 (alvos de 40 px em geral) ficaram para a Fase 9.

Ondas 1 a 5 (casca, menus, PWA, páginas públicas, desempenho do mapa de 4096 px) seguem em espera, conforme decisão de 29/12/2026.
