# FT1 — Rede de segurança

**Quando:** semana 1 (07/12 a 13/12/2026) · **Esforço:** ≈ 4,75 h · **Portão:** A

**Objetivo:** antes de mudar o schema e de convidar alguém, garantir quatro coisas: um backup restaurável, um alerta quando o site cai, páginas privadas fora dos buscadores e uma linha de base de consumo para comparar depois.

**Pré-requisitos:** nenhum. Esta é a primeira fase.

**Ordem:** T7.4 → T5.1 → T5.2 → T5.3 → T3.2 → T6.1 → T4.0. A T4.0 depende de uma sessão real, então agende-a para o próximo jogo do seu grupo.

---

## T7.4 Varredura de segredos (P0, 0,5 h)

O repositório `stsmuniz/vtt_98_se` é **público**, então qualquer segredo que já tenha passado pelo histórico está exposto.

- Já conferido em 07/12/2026: o `.env` nunca foi commitado (`git log --all -- .env` vazio), e `.env*` e `*.sqlite` estão no `.gitignore`.
- Rodar `gitleaks detect --log-opts="--all"` (ou `trufflehog git file://.`) sobre o histórico inteiro.
- No GitHub, em Settings > Code security, ativar **Secret scanning** e **Push protection** (gratuitos para repositório público).
- Conferir que arquivos enviados por usuários nunca vão para o git. Feito em 07/12: as pastas de imagens de teste (`public/tokens`, `public/scenarios`, `public/maps`) saíram do repositório e as linhas do banco que apontavam para elas foram apagadas. No mesmo dia o histórico foi reescrito com `git filter-repo`, sem essas pastas e sem `public/images/yoda.jpg`, e a `main` foi enviada com push forçado. Há um backup espelhado do repositório antigo fora do git. A reescrita mostrou o caminho caso a varredura abaixo encontre um segredo.
- Se algo aparecer: **primeiro troque a credencial** (Supabase, Upstash, Blob, SendPulse, OAuth), depois limpe o histórico.

**Pronto quando:** a varredura terminar sem achados (ou com todos os achados resolvidos) e o push protection estiver ativo.

**Resultado (07/12/2026):**
- `gitleaks git --log-opts="--all" --redact`: 86 commits, nenhum achado.
- `gitleaks dir` na pasta: 14 achados, todos em arquivos ignorados pelo git e nunca versionados (`.env`, `.env.local`, `.nuxt/`).
- No GitHub, *secret scanning* e *push protection* já estavam ativos, com 0 alertas. Os padrões genéricos (*non-provider patterns*) e a checagem de validade continuam desligados; são opcionais.
- Para repetir: `winget install Gitleaks.Gitleaks`, depois `gitleaks git --log-opts="--all" --redact .`.

## T5.1 Health check (P0, 0,5 h)

- Novo `server/api/health.get.ts`, fora de `/api/v1` para não passar pelo middleware de sessão:
  - roda `select 1` com `useDrizzle()` e um tempo-limite de 5 s;
  - responde `200 { ok: true, db: 'ok' }` ou `503 { ok: false, db: 'erro' }`;
  - cabeçalhos `Cache-Control: no-store` e `X-Robots-Tag: noindex`;
  - não consulta o Redis: cada consulta custaria comando do Upstash a cada 5 minutos, e o Redis é opcional para o app.
- Sem rate limit, porque o rate limit gasta Redis. A consulta é barata; se houver abuso, a chave geral e o firewall da Vercel resolvem.

**Pronto quando:** `curl https://www.vtt98se.com.br/api/health` devolver 200 e, localmente, com o container do Postgres parado, devolver 503.

## T5.2 Monitor de disponibilidade (P0, 0,5 h)

- Conta gratuita no **UptimeRobot**, com intervalo de 5 minutos. Plano Free (12/2026): 50 monitores, checagem a cada 5 min, monitor de palavra-chave incluído; uso comercial voltou a ser permitido nos termos de 26/05/2026. O Better Stack Free tem 10 monitores a cada 3 min, mas não ficou claro se o monitor de palavra-chave entra no plano grátis.
- Custo na Vercel: 2 monitores × 288 checagens/dia ≈ 17 mil invocações/mês, irrelevante para a cota do Hobby.
- Monitores:
  - `https://www.vtt98se.com.br/api/health` com palavra-chave `"ok":true`;
  - `https://www.vtt98se.com.br/`.
- Alertas por e-mail. Telegram ou Discord são opcionais.
- O monitor também impede a pausa do Supabase Free, que acontece depois de 7 dias sem atividade.

**Pronto quando:** apontar temporariamente um monitor para uma URL errada gerar o alerta, e o monitor certo estiver verde.

## T5.3 Backup do banco (P0, 2 h)

**Por que um repositório separado:** num repositório público, os artefatos e os logs do GitHub Actions podem ser vistos por qualquer pessoa. Um dump do banco tem e-mails e hashes de senha.

1. Criar o repositório **privado** `vtt98se-ops`. Ele também pode guardar, no futuro, scripts operacionais que não devem ser públicos.
2. Gerar um par de chaves [`age`](https://age-encryption.org) no seu computador: `age-keygen -o vtt98se-backup.key`.
   - A **chave privada** fica só com você (gerenciador de senhas + uma cópia offline). Nunca vai para o GitHub.
   - A **chave pública** (`age1...`) vai como variável do workflow. Assim a Action só consegue cifrar, nunca decifrar.
3. Secrets do repositório `vtt98se-ops`: `SUPABASE_POOLER_HOST`, `SUPABASE_PROJECT_REF`, `SUPABASE_PASSWORD`, `SUPABASE_CA_CERT` (o mesmo PEM usado em `server/db/ssl.cjs`).
4. `.github/workflows/backup.yml`:
   - gatilhos `schedule` (domingo, 06:00 UTC) e `workflow_dispatch`;
   - instala um `postgresql-client` da **mesma versão principal do servidor** [verificar com `select version()` no Supabase];
   - grava o CA num arquivo e roda `pg_dump --format=custom --no-owner --no-privileges --schema=public --schema=drizzle` pelo **pooler em modo sessão** (porta 5432, usuário `postgres.<ref>`) com `PGSSLMODE=verify-full` e `PGSSLROOTCERT`;
   - cifra com `age -r "$AGE_RECIPIENT"` e envia o arquivo `.dump.age` como artefato com `retention-days: 90`;
   - sem `set -x` e sem `echo` de variáveis. Os logs são privados, mas mantenha o hábito.
5. **Restauração (teste obrigatório):** baixar o artefato, `age -d -i vtt98se-backup.key`, subir o container (`docker compose up -d`), criar o banco `vtt_rpg_restore` e rodar `pg_restore --clean --if-exists --no-owner -d postgres://postgres:postgres@127.0.0.1:5432/vtt_rpg_restore arquivo.dump`. Conferir contagens com `scripts/list-tables.js` (passando `DATABASE_URL` para o banco restaurado) e comparar com Administração > Estatísticas.
6. Fica de fora, como risco aceito e documentado: as imagens do Blob e o estado do Redis (efêmero). A Política (T7.1) informa a retenção dos backups (90 dias).

**Pronto quando:** um dump gerado pela Action for decifrado e restaurado localmente, com as contagens batendo. Repetir o teste uma vez por mês (ritual do Plano).

**Como ficou (07/12/2026):**
- O repositório privado é o `stsmuniz/vtt98se-ops`.
  - **Secrets:** `SUPABASE_POOLER_HOST`, `SUPABASE_PROJECT_REF`, `SUPABASE_PASSWORD` e `SUPABASE_CA_CERT`.
  - **Variável:** `AGE_RECIPIENT`.
  - **Workflow:** `.github/workflows/backup.yml`.
  - O README do repositório tem o passo a passo da restauração.
- **Versões:** o Supabase roda o PostgreSQL 17.6, então o workflow instala o `postgresql-client-17` do PGDG.
- **A chave do `age` é pós-quântica** (`age1pq1…`), e isso exige `age` 1.3 ou mais novo. O apt do Ubuntu é mais antigo, então o workflow baixa o `age` v1.4.0 da página de releases e confere o SHA-256. Na máquina, instale com `winget install FiloSottile.age`.
- **O dump nunca fica sem cifra no runner:** sai do `pg_dump`, passa direto pelo `age` e vira artefato com `upload-artifact@v7`.
- **Restaurar num container descartável `postgres:17`** (`docker run --rm -d -p 127.0.0.1:5433:5432 -e POSTGRES_PASSWORD=postgres postgres:17`) e rodar o `pg_restore` de dentro dele. Não restaurar no container de desenvolvimento, que é `postgres:16`: o dump do 17 não restaura direito no 16.
- **Teste de 07/12/2026:**
  - dump de 64 KB, gerado em ~1 min;
  - `pg_restore` sem avisos;
  - as 16 tabelas (`public` + `drizzle`) com as mesmas contagens da produção;
  - RLS ativo nas 15 tabelas do `public`.
- **`age -d` acusando "unknown identity type"** quer dizer que o arquivo passado não é a chave privada. A chave privada começa com `# created` e tem uma linha `AGE-SECRET-KEY-…`. A linha `Public key: …` que aparece na tela é só a chave pública.
- **Depois do teste,** apague o `banco.dump` decifrado. Ele tem e-mails e hashes de senha.

## T3.2 `noindex` nas áreas privadas + `og:image` absoluto (P0, 0,5 h)

- Em `nuxt.config.ts > routeRules`, adicionar o cabeçalho `X-Robots-Tag: noindex, nofollow` em `/rooms/**`, `/dashboard/**`, `/turnoff`, `/dev/**`, `/api/**`, `/confirmar-email`, `/esqueci-senha` e `/redefinir-senha`.
  - [verificar] que os cabeçalhos de segurança de `'/**'` continuam presentes nessas rotas: as route rules do Nitro mesclam os objetos de `headers`, mas confira com `curl -I`.
  - **Não** coloque `Disallow: /rooms/` no `robots.txt`: o robô precisa ler a página para ver o `noindex`.
- **`og:image` absoluto:**
  - criar `runtimeConfig.public.siteUrl` (variável `NUXT_PUBLIC_SITE_URL`, padrão `https://www.vtt98se.com.br`);
  - trocar todo `og:image`/`ogImage`/`twitter:image` relativo pela URL absoluta: `nuxt.config.ts`, `app/pages/blog/[slug].vue` e qualquer outro resultado de `grep -rn "ogImage\|og:image\|twitter:image" app nuxt.config.ts`;
  - acrescentar `og:image:width`/`og:image:height` (1200×630, se a imagem tiver essa proporção).

**Pronto quando:** `curl -I https://www.vtt98se.com.br/rooms/qualquer` mostrar `X-Robots-Tag` e os cabeçalhos de segurança, e o Sharing Debugger do Facebook mostrar a imagem da home.

**Como ficou (07/12/2026):** a regra `NOINDEX` foi aplicada a todas as rotas da lista. Conferido com `curl` que os `headers` dessas regras se mesclam com os de `'/**'`: CSP e `X-Frame-Options` continuam presentes. O `og:image` usa `absoluteUrl(SHARE_IMAGE_PATH)` (`app/utils/siteUrl.ts`) nas 8 páginas que o declaravam. O `<head>` global também traz a URL absoluta e as medidas 1200×630, que conferem com a imagem.

## T6.1 Domínios: conferência (P0, 0,25 h)

- O apex → `www` já funciona.
- Conferir o que acontece em `vtt-98-se.vercel.app`. Se abre o site inteiro, configurar em Project > Domains o redirecionamento para `www.vtt98se.com.br` [verificar a opção no Hobby]. As URLs de preview continuam funcionando.
- O login continua aceito nesses hosts por `trustedOrigins()` (`VERCEL_PROJECT_PRODUCTION_URL`).

**Pronto quando:** só existir um endereço canônico público. O canonical por página fica para a T6.2.

## T4.0 Linha de base de consumo (P0, 0,5 h + uma sessão real)

Mede o que a seção 2 da visão geral só estima.

1. Rodar `vercel inspect <url-de-produção> --json` e anotar `memorySize` e `maxDuration` da função que serve `/api/rooms/[code]/events`.
2. Antes de uma sessão real do seu grupo (2 a 3 h, anotando quantas pessoas participaram), anotar:
   - no console do Upstash: comandos do dia/mês;
   - na aba Usage da Vercel: invocações, GB-h de memória provisionada, CPU ativa;
   - no Blob: armazenamento e operações.
3. Repetir as leituras logo depois da sessão.
4. Calcular **comandos Redis por participante-hora** e **GB-h por hora de sala aberta**, e projetar para 60 sessões de 3 h por mês com 5 participantes.
5. Registrar na tabela "Medições" do [README.md](README.md).

**Passo 1, feito em 07/12/2026** (`npx vercel@latest inspect <url> --json`; o CLI 59 instalado não mostra esses campos):
- **Uma função só:** o preset `vercel` do Nitro gera uma única função, `__fallback`, para todas as rotas. As outras entradas são aliases dela. Valores:
  - `memorySize` **2048 MB**;
  - `timeout` (maxDuration) **300 s**;
  - região **iad1** (Washington, EUA);
  - Node 24, Fluid compute.
- **Consequência para o SSE:** cada stream de `/api/rooms/[code]/events` cai depois de 5 min, e o `EventSource` reconecta sozinho.
  - Isso dá **12 invocações por participante-hora só de reconexão**.
  - Cada reconexão gasta os comandos Redis de entrada: inscrição no canal, rascunho e presença.
  - Some a isso o heartbeat a cada 20 s.
  - Usar essas referências ao calcular a projeção.
- **Latência entre função e banco:** a função roda em iad1 e o Supabase fica em us-west-2 (Oregon).
  - Medido em produção (tempo até o primeiro byte, 5 amostras): `/api/social-providers`, que não acessa o banco, ~0,18 s; `/api/health`, que roda um `select 1`, ~0,22 s.
  - São **~45 ms a mais por consulta**, em série, em toda requisição que usa o banco.
  - ~~Mudar a função para pdx1~~ (descartado em 07/12/2026). O Upstash fica em **us-east-1**, ao lado da função em iad1. Em pdx1, cada comando Redis (SSE, arraste ao vivo, dados) ficaria ~60 ms mais lento, justo na parte que mais precisa ser rápida.
  - O caminho certo é o inverso: **levar o banco para us-east-1**. Função, Redis e banco ficariam juntos, e também mais perto do Brasil.
  - Fica como tarefa no backlog (T5.7), com a restauração da T5.3 já testada. **Feita em 07/12/2026:** o banco agora está em us-east-1, e o `/api/health` responde tão rápido quanto uma rota sem banco.

**Decisão:** se a projeção passar de **70%** de qualquer limite, puxar a T4.8 para a FT3. Se passar de 100% mesmo com a T4.8, levar ao Plano de Ação a decisão entre pay-as-you-go no Upstash e mudança de arquitetura.

**Pronto quando:** a linha da tabela estiver preenchida e a decisão sobre a T4.8, registrada.

---

## Ao concluir a FT1

- [ ] Marcar as tarefas no README.
- [ ] Anotar no README o endereço do repositório `vtt98se-ops` e onde está guardada a chave privada (só o lugar, nunca a chave).
- [ ] Nenhum capítulo do manual muda nesta fase.
