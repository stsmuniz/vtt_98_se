# Estudo: infraestrutura na AWS

**Aberto em:** 07/12/2026 · **Situação:** em estudo, nada decidido.

**Preços conferidos** com a AWS Pricing API (MCP `awspricing` do plugin `deploy-on-aws`) e a documentação da AWS em 07/12/2026: veja a seção 9. Os marcados com **[awspricing]** ficaram confirmados. Valores em US$ por mês (730 h), sob demanda, sem impostos. Em reais: multiplique pelo câmbio do dia e some o IOF do cartão internacional.

**Premissa de carga:** a meta estendida do Plano, cerca de 20 mestres ativos.
- 60 a 100 sessões por mês, de 3 h, com mestre + 5 jogadores.
- No pico, 3 a 5 sessões simultâneas, ou seja, ~30 conexões abertas.
- Menos de 2 GB de imagens e menos de 200 MB de banco.

É uma carga pequena: qualquer opção abaixo aguenta com folga. A escolha é de custo, operação e calendário, não de capacidade.

---

## 1. Perguntas feitas e respostas até agora

| # | Pergunta | Resposta curta | Seção |
| --- | --- | --- | --- |
| P1 | Se fôssemos para a AWS e centralizássemos as ferramentas por lá, o que roda no free tier? | Nada relevante para um servidor ligado 24 h. O plano gratuito novo (créditos de US$ 100 a 200, 6 meses) é só para contas novas, e a conta já tem um Lightsail. As ofertas de 12 meses da conta antiga provavelmente venceram [confirmar com credenciais]. O que é grátis para sempre ajuda pouco: CloudFront com 1 TB/mês e 10 milhões de requisições, Lambda, cotas básicas do CloudWatch. | 3 |
| P2 | E o que não for grátis, quanto custa para ~20 mestres em 90 dias? | Depende do caminho: de US$ 1–2/mês (ficar, com o Upstash pago) a ~US$ 35–55/mês (AWS com serviços dedicados). | 3 |
| P3 | Dá para usar o servidor Lightsail que já existe (de outro projeto, a ser desativado)? | Melhor não reaproveitar: criar um novo e **apagar** o antigo. O Lightsail cobra instância parada, e um IP fixo solto custa ~US$ 3,60/mês. Também conferir snapshots, discos e buckets antigos. | 6 (M0), 9 |
| P4 | E sem o Lightsail, com serviços distintos e dedicados da AWS? Conveniência vem com custo. | Nesta escala, o Lightsail é **mais barato** que o EC2 equivalente, porque o pacote inclui IPv4, disco e tráfego. O custo da conveniência aparece nos tetos: pacotes fixos, escala horizontal limitada, integração com a VPC só por peering. Serviços dedicados saem 2 a 4 vezes mais caros e compram banco gerenciado com restauração por ponto no tempo, separação entre app e dados, caminho para escalar e IAM fino. | 4 |
| P5 | Usamos Redis para dar suporte ao SSE. Na AWS daria para usar Socket.IO de verdade? | Sim, com um processo Node que fica de pé (EC2, ECS ou Lightsail). O Redis só existe hoje porque as funções serverless não compartilham memória. Num servidor persistente ele vira opcional e só volta como *adapter* do Socket.IO se houver mais de uma instância. | 5 |
| P6 | Limpeza dos assets de teste que subiram no repositório. | **Feita** em 07/12: 45 arquivos de `public/tokens`, `public/scenarios` e `public/maps`, mais as linhas do banco que apontavam para eles (7 tokens, 3 cenários, 3 cenas, 1 sala). `LEGACY_PREFIXES` ficou só com `/assets/`. As pendências da limpeza estão na memória do projeto, fora do repositório. | — |

**Correção registrada:** a cota de comandos do Upstash deixou de ser o risco nº 1. O pay-as-you-go custa US$ 0,20 por 100 mil comandos, com 500 mil grátis: cerca de US$ 1–2/mês na meta ([visão geral, 2.1](00-visao-geral.md)).

---

## 2. Por que a stack atual tem esses limites

| Limite | Causa | Num servidor persistente |
| --- | --- | --- |
| Comandos do Upstash (presença, pub/sub, rascunho ao vivo, rate limit) | Instâncias serverless não compartilham memória nem conexões | Some: tudo fica em memória num processo só |
| Duração máxima da stream SSE, com reconexões periódicas | Limite de duração das Functions | Some |
| Uso não comercial do Hobby × pedido de Pix | Termos do plano | Some (a AWS não tem essa cláusula) |
| Cotas do Blob (armazenamento, operações, transferência) | Plano Hobby | Troca por S3 + CloudFront, centavos por mês |
| Supabase Free: 500 MB, sem backup | Plano gratuito | RDS com backup automático, ou Postgres próprio |
| Latência entre app e banco | O banco está no Supabase em **us-west-2 (Oregon)**; a região das Functions da Vercel não está fixada no código [conferir no painel] | App e banco na mesma região |

**O que não some ao sair da Vercel:**
- você passa a operar a máquina: atualizações, TLS, backup, monitoramento, firewall;
- acabam os deploys de preview automáticos;
- é preciso montar o deploy (GitHub Actions);
- a proteção contra DDoS passa a depender do CloudFront ou de outro CDN na frente.

---

## 3. Caminhos e custos (cerca de 20 mestres)

| Caminho | US$/mês | 90 dias | Esforço de migração | Socket.IO? |
| --- | --- | --- | --- | --- |
| A. Ficar: Vercel Hobby + Supabase + Blob, com Upstash pago | ~1–2 | ~5 | 0 | Não (SSE) [ver P7] |
| B. Ficar, com Vercel Pro (se o Pix não for aceito no Hobby) | ~22 | ~66 | 0 | Não (SSE) [ver P7] |
| C. Vercel + **AppSync Events** no tempo real (híbrido) | ~2–4 (+20 se Pro) [awspricing] | ~10 | 8–12 h | WebSocket gerenciado, não Socket.IO |
| D. Lightsail São Paulo, tudo numa máquina (2 GB) | ~13–14 (instância a US$ 12, mesmo preço da Virgínia [awspricing]) | ~40 | 15–20 h (+10–14 h para Socket.IO) | Sim |
| **E. AWS dedicada, enxuta, us-east-1** (EC2 + RDS + S3/CloudFront) | **~32–33** [awspricing] | ~100 | 28–42 h (+10–14 h para Socket.IO) | Sim |
| **F. AWS dedicada, enxuta, sa-east-1** | **~56–57** [awspricing] | ~170 | igual a E | Sim |
| G. AWS dedicada, escalável (ALB + 2 EC2 + ElastiCache + RDS), us-east-1 | ~80–90 (ElastiCache confirmado; ALB não consultado) | ~240–270 | E + ~10 h | Sim, com *adapter* Redis |
| H. Padrão do plugin (Fargate + ALB + Aurora Serverless v2) | ~70–110 (tabela do próprio plugin) | ~210–330 | 30–40 h | Sim |
| I. Serverless puro (Lambda + API Gateway WebSocket/AppSync + RDS) | ~15–30 (o banco domina) | — | 50+ h, reescrita grande | Não (outro modelo) |

**Fora da AWS:** a Vercel documenta Socket.IO nas Functions (só com `transports: ['websocket']`). Mas a conexão cai quando a função atinge a duração máxima, e o envio para todas as instâncias continua precisando de um *adapter* Redis. Ou seja, dá comunicação nos dois sentidos, mas não tira o Redis nem as reconexões: veja P7 na seção 8.

---

### 3.1 Google Cloud (pergunta P9, 07/12/2026)

Fontes: documentação de free tier e do Cloud Run, e **preços confirmados em 07/12/2026 na API Cloud Billing Catalog** (SKUs on-demand em USD, tabela abaixo).

| Caminho | US$/mês [gcp-api] | Migração | Observação |
| --- | --- | --- | --- |
| **J. VM e2-micro sempre grátis** (us-west1/us-east1) + Supabase Free + Socket.IO em memória (sem Redis) + Cloud Storage | **~0–1** | 12–16 h (+10–14 h para Socket.IO) | Ver abaixo |
| J-SP. O mesmo em São Paulo (fora do free tier) | ~10–11 | igual a J | e2-micro a US$ 9,71 + 10 GB de disco padrão a US$ 0,60. Mesma faixa do Lightsail de 1 GB em SP (US$ 7) |
| K. Cloud Run + Cloud SQL db-f1-micro + Upstash | ~22–25 só com instância nas sessões; ~60 com 1 instância sempre ligada | 30–45 h | O Cloud Run cobra a instância inteira enquanto houver WebSocket aberto; timeout máximo de 60 min (reconexões); afinidade de sessão é só "melhor esforço", então várias instâncias exigem *adapter* Redis. O Memorystore sozinho custa mais que o resto. Não compensa nesta escala |
| L. VM e2-small paga + Cloud SQL db-f1-micro, us-west1/us-east1 | ~23–25 | 28–42 h | Equivale ao caminho E da AWS (~32–33), uns 25% mais barato |
| L-SP. O mesmo em São Paulo | ~37–38 | igual a L | Equivale ao caminho F da AWS (~56–57), uns 33% mais barato |

**Preços unitários (API Cloud Billing Catalog, 07/12/2026):**

| Item | us-west1 / us-east1 | southamerica-east1 |
| --- | --- | --- |
| E2: vCPU / GB de RAM por hora | US$ 0,02181 / 0,00292 | US$ 0,03462 / 0,00464 |
| e2-micro (0,25 vCPU, 1 GB) por mês | US$ 6,11, **grátis no free tier** | US$ 9,71 |
| e2-small (0,5 vCPU, 2 GB) por mês | US$ 12,23 | US$ 19,41 |
| Disco padrão (GB/mês) | **30 GB grátis**, depois US$ 0,04 | US$ 0,06 |
| Disco balanceado (GB/mês) | US$ 0,10 | US$ 0,15 |
| IP externo de VM comum | 744 h/mês grátis (1 IP o mês inteiro), depois US$ 0,005/h | idem (SKU global) |
| Saída para a América do Sul (GB) | 1 GB grátis, depois **US$ 0,19** | US$ 0,19 (sem cota grátis) |
| Cloud SQL PostgreSQL zonal, Micro (db-f1-micro) | US$ 0,0105/h = US$ 7,67/mês | US$ 0,0158/h = US$ 11,53/mês |
| Cloud SQL PostgreSQL zonal, Small (db-g1-small) | US$ 0,035/h = US$ 25,55/mês | US$ 0,0525/h = US$ 38,33/mês |
| Cloud SQL, disco SSD / HDD (GB/mês) | US$ 0,17 / 0,09 | US$ 0,255 / 0,135 |
| Cloud Run por instância: vCPU-s / GiB-s | US$ 0,000018 / 0,000002 (1 vCPU ligada o mês todo ≈ US$ 47) | US$ 0,0000216 / 0,0000024 (≈ US$ 57) |
| Cloud Run por requisição: vCPU-s / GiB-s | US$ 0,000024 / 0,0000025 | US$ 0,0000336 / 0,0000035 |
| Cloud Run: requisições | 2 milhões grátis, depois US$ 0,40 por milhão | idem |
| Cloud Storage Standard regional (GB/mês) | 5 GB grátis (US), depois US$ 0,02 | US$ 0,035 |

Conta do caminho K nas sessões: 60 sessões × 3 h com 1 vCPU e 512 MiB dão ~US$ 11 de Cloud Run, já descontado o free tier de 180 mil vCPU-s. Somam-se o Cloud SQL (~US$ 9,40 com 10 GB de SSD), o Upstash (US$ 1–2) e a saída de dados (~US$ 1).

**Caminho J, o diferencial do GCP:** o free tier "sempre grátis" do Compute Engine inclui, sem prazo:
- 1 VM **e2-micro** (2 vCPUs compartilhadas, 1 GB de RAM) num destes lugares: us-west1 (Oregon), us-central1 (Iowa) ou us-east1 (Carolina do Sul);
- 30 GB de disco padrão;
- **IP externo sem cobrança** (744 h/mês grátis no SKU);
- 1 GB de saída de dados por mês; acima disso, **US$ 0,19/GB para a América do Sul** (US$ 0,12 para a América do Norte). Os jogadores estão no Brasil, então vale o preço mais alto.

A AWS não tem nada parecido depois do primeiro ano.

**Cabe?**
- **Memória:** o app Nuxt em Node (~200–350 MB) cabe com swap. O Postgres **não** cabe junto: fica no Supabase Free.
- **CPU:** a vCPU compartilhada tem linha de base baixa. A conversão de imagens com `sharp` (T4.2) pode levar alguns segundos por mapa. Aceitável com pouco tráfego.
- **Tráfego de saída:** ~3–5 GB/mês de mapas e tokens na meta custam ~US$ 0,40–0,80. Mantendo as imagens no Vercel Blob, isso cai para quase zero.

**Região:**
- O Supabase atual fica em us-west-2 (AWS Oregon), vizinho do us-west1 (GCP Oregon): latência entre app e banco de poucos ms. Do Brasil, porém, são ~170–200 ms.
- A alternativa é criar um projeto Supabase novo em us-east-1 (dump e restore, ~2 h) e usar a VM em us-east1: ~120–130 ms do Brasil.

**O que resolve:** sai da Vercel, o que resolve a questão do Pix no Hobby. Tira a dependência do Upstash para tempo real, porque com um processo só tudo fica em memória. Permite Socket.IO.

**O que não resolve:**
- O banco continua no Supabase Free (500 MB, sem backup), e o backup segue sendo a T5.3.
- É uma máquina única e pequena, que você opera sozinho.
- O crédito de US$ 300 do GCP é só para conta nova; provavelmente não se aplica.

**Comparação direta:** com o mesmo trabalho de migração, o caminho J custa ~US$ 0 contra ~US$ 12 do Lightsail. Em troca, tem 1 GB de RAM em vez de 2 e cobra o tráfego de saída. É a melhor opção **se** a questão do Pix obrigar a sair da Vercel durante os 90 dias.

## 4. Arquitetura com serviços dedicados (caminhos E/F)

| Função hoje | Serviço na AWS | US$/mês us-east-1 | US$/mês sa-east-1 | Observação |
| --- | --- | --- | --- | --- |
| Vercel Functions (Nuxt/Nitro) | **EC2 t4g.small** (Graviton ARM, 2 vCPU, 2 GiB), Amazon Linux 2023, Nitro com preset `node-server` em Docker ou systemd | 12,26 (US$ 0,0168/h) | 19,56 (US$ 0,0268/h) | O t4g.micro (1 GiB: 6,13 / 9,78) é apertado com `sharp`. O teste grátis do t4g.small (750 h/mês) **termina em 31/12/2026**, então não ajuda |
| Disco | EBS gp3 20 GB | 1,60 (US$ 0,08/GB) | 3,04 (US$ 0,152/GB) | |
| IP público | IPv4 público | 3,65 (US$ 0,005/h) | 3,65 | Sem ele, seria preciso um NAT Gateway (~US$ 32): evitar |
| Supabase Postgres | **RDS PostgreSQL db.t4g.micro**, single-AZ, gp3 20 GB, subnet privada, backup automático de 7 dias com restauração por ponto no tempo | 11,68 + 2,30 (US$ 0,016/h; US$ 0,115/GB) | 24,82 + 4,38 (US$ 0,034/h; US$ 0,219/GB) | Em São Paulo o RDS custa **2,1×**. Alternativa: Postgres no próprio EC2 (−US$ 14 a 29, mas o backup é seu) |
| Upstash Redis | **Nenhum** (instância única, tudo em memória) ou **Valkey** em contêiner no EC2 (US$ 0) | 0 | 0 | ElastiCache só no caminho G: cache.t4g.micro Valkey a **9,34** (us-east-1) ou **17,52** (sa-east-1) |
| Vercel Blob | **S3** privado + **CloudFront** com OAC | ~0,05 (US$ 0,023/GB) | ~0,08 (US$ 0,0405/GB) | Com o plano Free do CloudFront, 5 GB de S3 já vêm incluídos |
| CDN, TLS e proteção da Vercel | **CloudFront**, plano de preço fixo **Free** (US$ 0): 1 milhão de requisições, 100 GB de transferência e 5 GB de S3 por mês, com WAF, proteção DDoS, DNS do Route 53, certificado TLS e logs | 0 | 0 | O plano **não cobra excedente: limita (throttle) ao passar da cota**. O próximo plano é o Pro (US$ 15: 10 milhões de requisições, 50 TB, 50 GB de S3). A alternativa é o pagamento por uso (1 TB e 10 milhões de requisições grátis por mês, sem WAF incluído). Cada plano cobre 1 distribuição e 1 domínio raiz. WebSocket: o CloudFront fecha a conexão depois de **10 min sem bytes** vindos da origem; o ping do Socket.IO (25 s) evita isso |
| DNS (hoje na Vercel ou no registro.br) | **Route 53** | 0 (incluso no plano do CloudFront) ou 0,50 | igual | O domínio `.br` continua no registro.br; só os NS apontam para a AWS |
| SendPulse (e-mail) | **SES** (opcional) | ~0,10 | ~0,10 | Exige DKIM/SPF/DMARC e pedido de saída do sandbox (1–2 dias). Dá para manter o SendPulse |
| Variáveis de ambiente | **SSM Parameter Store** (SecureString) | 0 | 0 | Evitar o Secrets Manager (US$ 0,40 por segredo) |
| Cron da Vercel | **systemd timer** no EC2, ou EventBridge Scheduler | 0 | 0 | |
| Logs da Vercel | **CloudWatch Logs** + agente | 0–2 | 0–2 | Definir retenção (30 dias) |
| Deploy da Vercel | **GitHub Actions** (runner ARM grátis em repositório público) + papel IAM via OIDC + **SSM Run Command**, sem SSH aberto | 0 | 0 | ECR para as imagens: centavos |
| Backup | Backup automático do RDS + `pg_dump` semanal no S3 + snapshot do EBS (DLM) | ~0,5–1 | ~1 | Substitui o desenho de backup da T5.3 (repositório privado + age) |
| **Total enxuto** | | **~32–33** | **~56–57** | Sem ElastiCache, sem ALB, sem NAT |

**Região:**
- **São Paulo:** latência de ~10–30 ms para jogadores no Brasil, contra ~110–130 ms na Virgínia.
- **Virgínia:** ~42% mais barata no total, principalmente por causa do RDS.
- O arraste de token a 120 ms ainda é jogável; o Roll20 e o Foundry hospedados nos EUA são usados no Brasil.
- Recomendação provisória: **us-east-1** enquanto o custo pesar; mudar para São Paulo se os testes com jogadores reclamarem do atraso.
- Se o banco ficasse no Supabase (Oregon), o app teria de ficar em **us-west-2**; em São Paulo, cada consulta pagaria ~180 ms.

**Para escalar depois (caminho G):** ALB (~US$ 18–22) + Auto Scaling Group com 2 instâncias + ElastiCache Valkey para o *adapter* do Socket.IO. Só com evidência de carga, que não é o caso para 20 mestres.

---

## 5. Tempo real: Redis/SSE hoje × Socket.IO

**Hoje:**
- `events.get.ts` (SSE), mais `live.post.ts`, `point.post.ts` e `dice.post.ts` como POSTs;
- `roomHub.ts` com um `Map` local de streams e pub/sub no Redis para alcançar as outras instâncias;
- presença, rascunho ao vivo, tokens do `/join`, histórico de dados, rate limit e chaves gerais no Redis.

O Redis **não foi uma escolha para o SSE**. Foi a forma de contornar o serverless: o PATCH que salva a sala roda numa instância e a stream do jogador em outra.

**Com um servidor persistente e Socket.IO:**

| Peça | Como fica |
| --- | --- |
| Conexão | `socket.io` no Nitro (preset `node-server`). O guia oficial "How to use with Nuxt" liga o `engine.io` ao Nitro com `experimental.websocket` [verificar a versão atual para Nuxt 4] |
| Salas | `socket.join(code)` e `io.to(code).emit(...)`. Os handlers PATCH/PUT/DELETE de `/api/v1/rooms/**` emitem direto, pois estão no mesmo processo |
| Movimento do mestre | Evento no socket em vez de um POST por arraste: menos latência, sem requisição HTTP por movimento |
| Jogadores | Passam a poder enviar eventos, o que abre caminho para jogador mover o próprio token (hoje impossível sem novo endpoint) |
| Autenticação | Middleware do handshake: dono pelo cookie do better-auth; visitante de sala com senha pelo token do `/join`. Esse token pode virar assinado (HMAC) e dispensar armazenamento |
| Reconexão | Automática no cliente, mais *connection state recovery* do Socket.IO 4.6+, que reenvia o que se perdeu numa queda curta. Resolve boa parte da T5.5 |
| Presença | Em memória por sala (`io.in(code).fetchSockets()`) |
| Rate limit e chaves gerais | Em memória (instância única) ou no Postgres |
| Mais de uma instância | *Adapter* Redis Streams (`@socket.io/redis-streams-adapter`, compatível com a recuperação de estado) no ElastiCache/Valkey. Com `transports: ['websocket']`, o ALB não precisa de sessão fixa |
| Cliente | `socket.io-client` (~14 KB gzip) em `app/pages/rooms/[code].vue`, no lugar do `EventSource` |
| Timeouts | Ping do Socket.IO a cada 25 s, abaixo do timeout ocioso do ALB (60 s) e do CloudFront [verificar o limite do CloudFront para WebSocket] |

**Alternativa mais leve:** WebSocket puro com crossws, nativo do Nitro. É menos dependência, mas reconexão, salas e reenvio ficam por nossa conta. Para um desenvolvedor sozinho, o Socket.IO entrega mais pronto.

**Esforço:** 10–14 h, com testes, contando a remoção do SSE e do Upstash.

**Ordem que reduz o risco:**
1. Migrar primeiro **sem** mexer no tempo real. O Upstash é REST e funciona do EC2 sem mudança.
2. Trocar o SSE pelo Socket.IO numa segunda etapa.

---

## 6. Plano de migração (caminhos E/F)

| Etapa | Conteúdo | Horas |
| --- | --- | --- |
| M0 Conta | Usuário IAM ou Identity Center com MFA (nunca a conta raiz); AWS Budgets com alertas em US$ 20, 40 e 60; Cost Anomaly Detection; escolher a região; conferir o free tier; apagar o Lightsail antigo | 1–2 |
| M1 Infraestrutura como código | CDK em TypeScript (padrão do plugin) ou Terraform: VPC sem NAT, security groups, EC2 com papel IAM e IMDSv2, RDS privado e cifrado, S3 privado, CloudFront com 2 comportamentos (`/_nuxt/*` e imagens com cache; o resto sem cache e com WebSocket), certificado ACM em us-east-1, zona no Route 53, identidade no SES, parâmetros no SSM, alarmes, papel OIDC do GitHub | 8–12 |
| M2 App em servidor Node | Preset `node-server`; Dockerfile ARM (`sharp` linux-arm64); variáveis vindas do SSM; `trustedOrigins` sem `VERCEL_*`; health check; conferir o @nuxt/content (SQLite) no servidor | 3–5 |
| M3 Imagens: Blob para S3 | `imageStorage.ts` (PutObject), `deleteUnreferencedBlobs` (DeleteObjects), `imageUrls.ts` (host permitido = domínio de imagens). Script que copia o Blob para o S3 e reescreve as URLs em `tokens`, `scenarios`, `documents`, no JSON de `scenes.tokens` e em `rooms.snapshot`. Blob só leitura por 30 dias | 4–6 |
| M4 Banco: Supabase para RDS | `pg_dump`/`pg_restore`, incluindo `drizzle.__drizzle_migrations`; CA do RDS em `ssl.cjs`; configs do drizzle sem pooler; o RLS pode continuar, sem efeito fora do Supabase | 2–4 |
| M5 Tempo real | SSE + Upstash para Socket.IO (seção 5). **Pode ficar para depois da virada** | 10–14 |
| M6 E-mail (opcional) | SendPulse para SES; DNS do domínio; saída do sandbox | 2–3 |
| M7 CI/CD | GitHub Actions: build ARM, imagem no ECR, deploy por SSM, migração do drizzle antes de trocar a versão, rollback para a tag anterior | 3–4 |
| M8 Operação | Agente do CloudWatch, alarmes (CPU, memória, disco, conexões e espaço do RDS, 5xx), uptime, retenção de logs, atualizações (SSM Patch Manager ou `dnf-automatic`), runbook | 3–4 |
| M9 Virada | Baixar o TTL do DNS 48 h antes; janela de manutenção; dump e restauração finais com sincronização do Blob; trocar os NS; conferir os redirect URIs do login social; manter a Vercel no ar por 2 semanas para rollback; depois desligar Vercel, Supabase, Upstash e Blob | 3–4 |
| Política de privacidade | Os operadores mudam (Vercel, Supabase e Upstash saem; entra a AWS): nova versão da política, junto com a T7.1 se possível | 1 |
| **Total** | **Sem M5: ~28–42 h · Com M5: ~38–56 h** | |

Para comparar, o Lightsail (caminho D) leva ~15–20 h sem Socket.IO: M1 fica bem menor, sem RDS separado nem CloudFront obrigatório.

---

## 7. Impacto no calendário e nas fases do guia

**Calendário:**
- As FT1 a FT4 somam ~24 h em 3 semanas, ou seja, ~8 h por semana.
- Uma migração de 40–55 h, nesse ritmo, são **mais 5 a 7 semanas**.
- Feita antes do Portão A, o portão sai de 27/12 para **fevereiro**, e o Portão B passa da revisão da semana 13 (01 a 07/03).
- Feita entre os portões, a migração acontece com mestres usando, o que é mais arriscado.

**Fases que mudam com a migração:**

| Tarefa | Muda para |
| --- | --- |
| T4.0 Linha de base / T5.6 Teste de carga | Medem CPU, memória e latência do EC2/RDS em vez de cotas |
| T4.8 Reduzir comandos Redis | Some |
| T4.4 Chaves gerais | Saem do Redis e vão para o banco ou o Parameter Store |
| T5.3 Backup | Backup automático do RDS + `pg_dump` no S3. O repositório privado com `age` deixa de ser necessário |
| T5.5 Resiliência | Quase toda coberta pela reconexão e recuperação do Socket.IO |
| T1.5 Sessões qualificadas | Medidas por eventos de conexão e desconexão do socket, em vez do heartbeat SSE |
| T4.6a Apagar arquivo | DeleteObject no S3 |
| T3.1 Card de convite | `/rooms` pode passar a ter SSR, o que simplifica |
| T6.1 Domínios | Route 53 e ACM |
| T7.1 Política | Operadores novos |

---

## 8. Decisões em aberto

| # | Decisão | Depende de | Recomendação provisória |
| --- | --- | --- | --- |
| D1 | Pix × termos do Hobby | Ler as Fair Use Guidelines da Vercel | Decisão 2 do Plano. É o gatilho principal de saída da Vercel |
| D2 | **Caminho de infraestrutura** (A a I) | D1, os preços confirmados (seção 9) e as horas disponíveis | **Não migrar durante os 90 dias**: a carga não exige e a migração consome 1 a 2 fases do guia. Ligar o Upstash pago (A). Se D1 obrigar a sair da Vercel: **J (e2-micro grátis no GCP)**, com preços confirmados na seção 3.1; o Lightsail (D) fica como reserva se 1 GB de RAM não bastar. A AWS dedicada (E/F, depois G) é o alvo depois da semana 13, se houver tração |
| D3 | Região | Custo × latência | us-east-1 primeiro; São Paulo se os jogadores reclamarem do atraso |
| D4 | RDS × Postgres no EC2 × manter o Supabase | Custo × operação | RDS: o backup e a restauração por ponto no tempo valem os ~US$ 14 |
| D5 | Socket.IO × WebSocket puro × manter o SSE | Caminho escolhido | Socket.IO, em etapa separada (M5) |
| D6 | Instância única × várias | Carga medida | Única. ElastiCache só com evidência |
| D7 | SES × SendPulse | Vontade de centralizar | Manter o SendPulse até a virada estabilizar |
| D8 | CDK × Terraform | Preferência | CDK em TypeScript (padrão do plugin, mesma linguagem do app) |
| P7 | **Socket.IO na própria Vercel?** | **Respondida em 07/12.** A documentação da Vercel mostra Socket.IO numa Function (servidor `http` exportado, cliente com `transports: ['websocket']`). Mas: (a) a conexão fecha quando a função atinge a duração máxima, e o cliente precisa reconectar; (b) cada conexão fica numa instância, então avisar todos os jogadores continua exigindo *adapter* Redis (Upstash por TCP, contando comandos); (c) a integração com Nuxt/Nitro no preset da Vercel não está documentada | Ganha só a comunicação nos dois sentidos. **Não justifica, sozinha, reescrever o tempo real na Vercel** |
| P8 | **AppSync Events** como tempo real gerenciado (caminho C) | **Preço confirmado:** US$ 1,00 por milhão de operações (publicação, entrega, conexão, inscrição) e US$ 0,08 por milhão de minutos de conexão. Na meta, ~US$ 2/mês | Continua sendo a opção mais barata para tirar o pub/sub e a presença do Upstash sem sair da Vercel. Falta avaliar a autenticação (Lambda authorizer ou token próprio) |

---

## 9. Verificação com o plugin (07/12/2026)

**Ambiente:**
- Plugin `deploy-on-aws@agent-plugins-for-aws` no escopo do usuário.
- AWS CLI 2.43.
- Perfil `vtt98se`: usuário IAM só de leitura, criado pelo dono da conta, com `AWS_PROFILE` no ambiente.
- O MCP `awsiac` do plugin não conectou (timeout). Não fez falta: é de infraestrutura como código.

**Checklist:**
- [x] Preços em us-east-1 e sa-east-1 de EC2 t4g, EBS gp3, IPv4 público, RDS PostgreSQL db.t4g.micro e gp3, ElastiCache Valkey t4g.micro e S3: valores na seção 4. **Faltam** o ElastiCache Serverless e o ALB, que só importam no caminho G.
- [x] Teste grátis do t4g.small: vale para clientes novos e antigos, mas **só até 31/12/2026**. Não ajuda.
- [x] Free tier da conta: programa antigo (a API do plano gratuito novo não tem dados da conta). Só aparecem ofertas "Always Free"; nenhuma oferta de 12 meses ativa.
- [x] Planos de preço fixo do CloudFront: Free (US$ 0; 1 milhão de requisições; 100 GB; 5 GB de S3), Pro (US$ 15; 10 milhões; 50 TB; 50 GB), Business (US$ 200), Premium (US$ 1.000). Incluem WAF, DDoS, DNS do Route 53, TLS, logs e computação na borda. Ao passar da cota, **limita em vez de cobrar**. Ainda em aberto: se cada mensagem de WebSocket conta como requisição (provavelmente não).
- [x] Tempo ocioso do WebSocket: CloudFront fecha depois de 10 min sem bytes da origem. ALB: 60 s por padrão (ajustável). Ping do Socket.IO a cada 25 s: ok.
- [ ] SES: não consultado. O preço público é US$ 0,10 por mil e-mails; só importa se D7 mudar.
- [x] Lightsail em sa-east-1: mesmo preço da Virgínia (US$ 7 o de 1 GB e US$ 12 o de 2 GB, ambos com IPv4).
- [x] AppSync Events: US$ 1,00 por milhão de operações e US$ 0,08 por milhão de minutos de conexão. Falta avaliar a autenticação.
- [x] Vercel com Socket.IO: respondida em P7.
- [x] Inventário do Lightsail antigo: 1 instância nano (US$ 5/mês, ligada desde 04/2024) com IP fixo associado e 1 zona de DNS, tudo em us-east-1. Nada em outras regiões; não há snapshots, discos, buckets nem bancos. Apagar exige permissão de escrita no Lightsail, a acrescentar só nessa hora e com confirmação do dono.

- [x] Preços do GCP (07/12/2026): API Cloud Billing Catalog, com chave de API restrita a essa API em um projeto só para isso. Valores na seção 3.1. O free tier do e2-micro vem da documentação; o do disco padrão (30 GB), do IP (744 h) e do Cloud Storage (5 GB) aparece nas próprias faixas dos SKUs.

**Pendente para fechar o estudo:** a decisão D2, registrada nas "Decisões técnicas" do [README](README.md).
