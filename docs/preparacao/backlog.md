# Backlog (depois do Portão B)

Escolha pelos dados do Funil e das entrevistas da Fase 1 do Plano de Ação; nada aqui bloqueia os portões. Antes de começar um item, transforme-o numa especificação no mesmo formato das FTs (arquivos, critério de pronto).

## T2.7 Sala de demonstração pública (P1, condicional, 2 h)

**Condição:** só fazer se a T5.6 mostrar que o custo por **visitante-hora** cabe na folga. Cada visitante mantém uma stream SSE aberta e gasta comandos Redis. Até lá, o vídeo da landing (T6.3) cumpre o papel de "ver funcionando".

**O que fazer:**
- Sala do seu usuário identificada por `DEMO_ROOM_CODE` (variável de ambiente), sem senha e sem aprovação.
- Botão na home: "Ver uma mesa funcionando".
- Visitantes entram com nome automático ("Visitante 482"), sem o diálogo de nome.
- O jogador já não consegue mover nada: `live.post.ts` só aceita o dono. Confira chamando a API diretamente.
- Rolagem: o intervalo de 5 s já existe, e o histórico mostra as últimas 20.
- Faixa no topo: "Você está numa sala de demonstração. Criar minha mesa grátis", com o link `/?utm_source=demo&utm_medium=sala&utm_campaign=faixa`.
- Reset diário no job diário (T4.5): restaurar o snapshot a partir da cena de origem e limpar o histórico de dados.
- Eventos e sessões marcados como demo (`room_sessions.is_demo`, `props.demo`) e excluídos do Funil.
- Desconexão por inatividade em 15 min, mais rígida que a da T5.5.

**Pronto quando:** 10 visitantes simultâneos virem o mesmo estado, nenhum conseguir alterá-lo, e o custo medido por visitante-hora estiver registrado.

## T2.8 Tour opcional do Joey (P1, condicional, 4 h)

**Condição:** só depois de 3 testes de usabilidade que mostrem uma confusão que o passeio resolveria.

- Reaproveitar o balão do `app/components/editor/JoeyPopup.vue`.
- Oferta ao abrir a Sala de Exemplo pela primeira vez: "Sim", "Agora não", "Não mostrar mais".
- 4 passos que avançam quando a ação acontece:
  1. arrastar um token;
  2. rolar um dado;
  3. convidar;
  4. fim, com "F1 abre o manual".
- Nunca para jogadores. Pular em todos os passos, Esc fecha, respeita `prefers-reduced-motion`.
- Progresso em `user_onboarding.state`; eventos `tour_*`.
- **Medir:** a ativação (3 ações em 5 minutos) antes e depois. Se não subir, remover.

## T2.9 Mestre sem cadastro (P2, 4 h)

**Condição:** só se o Funil mostrar o cadastro como o maior ponto de queda.

- Plugin `anonymous` do better-auth [verificar] para uma conta anônima com Sala de Exemplo, que vira conta real no cadastro e expira em 24 h.
- Cota menor para contas anônimas.
- Limpeza no job diário.

## T3.6 Imagem de compartilhamento por post (P1, 1 h)

- Campo `image` opcional no schema da coleção `blog` (`content.config.ts`).
- `ogImage` absoluto em `app/pages/blog/[slug].vue`, com reserva na imagem padrão.

## T4.6b Varredura mensal de órfãos (P1, 1 h)

- No job diário, no dia 1 do mês: `list()` do Blob, que custa 1 operação avançada por 1.000 arquivos.
- Comparar com `findReferencedUrls` e apagar os órfãos com mais de 7 dias.
- Registrar a quantidade na auditoria.

## T4.7 Janela "Propriedades de Disco" (P1, 2 h)

- O gráfico de pizza clássico do Windows 98 mostrando o espaço usado e o livre da cota (T4.1), na `PropertiesApp`.
- Acesso por um ícone "Meu disco" ou pela conta do usuário.

## T6.3 Landing: vídeo, como funciona, FAQ (P1, 2 h)

- GIF ou vídeo de 30 s mostrando uma sessão (gravar a one-shot do Plano).
- "Como funciona" em 3 passos.
- Perguntas frequentes, a partir de `content/manual/12-perguntas-frequentes.md`.
- Botão "Criar minha mesa grátis".
- A home (`app/pages/index.vue`) já tem o Dicey.

## T6.4 Ferramentas sem login (P2, 4 h)

- `/rolador-de-dados` público, com o `DiceRoller` e o `diceEngine` carregado sob demanda (nunca por import estático: o mathjs tem ~700 KB).
- Pensado para buscas como "rolar dados online", com chamada para criar uma mesa.

## T8.1 Janela "Enviar comentários" (P1, 2 h)

- App "Enviar comentários…" no menu Iniciar e no menu Ajuda das salas.
- Tabela `feedback`, com RLS:
  - `user_id` (SET NULL);
  - `category` (bug, ideia, elogio, outro);
  - `message` (até 2.000 caracteres);
  - `route`;
  - `created_at`.
- Rate limit, applet de leitura no painel e evento `feedback_sent`.
- Mencionar na política de privacidade.

## T2.10 Tokens controlados por jogadores (P1, 4–6 h)

**Pedido do dono em 07/12/2026.** O mestre atribui um token a um jogador, e o jogador passa a mover esse token. **Não depende** de Socket.IO nem de trocar a infraestrutura.

**Base que já existe:** todo visitante recebe no `/join` um token opaco que o identifica como participante (`id` + nome único na sala; `server/utils/roomParticipants.ts`). Ele já é exigido por `events.get.ts` e `dice.post.ts`.

**O que fazer:**
- Campo `controlledBy?: string` (nome do participante) em `SceneToken`. O nome é melhor que o `id`, porque o `id` muda se o jogador entrar de outro aparelho ou depois que o token de acesso vencer. O nome é único por sala.
- Na sala, o mestre atribui pelo menu de contexto do token, com a lista vinda da presença.
- Endpoint `POST /api/rooms/:code/move`, a partir do participante identificado pelo token:
  - confere que o token da cena é controlado por aquele nome;
  - aceita só posição (x, y), nunca tamanho, imagem ou atributos;
  - limita a área ao tamanho da cena;
  - tem rate limit por participante;
  - publica o movimento na sala pelo hub atual, com o mesmo efeito do `live.post.ts` do mestre.
- No cliente, o token atribuído fica arrastável só para aquele jogador, que envia a posição ao soltar. Opcional: envio limitado a ~5/s durante o arraste.
- Conflito: se o mestre mover o mesmo token, vale a última mensagem. O mestre sempre pode retomar o controle.

**Custo:** alguns comandos Redis por movimento, ou seja, centavos com o Upstash pago. Com Socket.IO (seção 5 do [estudo de infra](estudo-infra-aws.md)), o arraste ficaria mais fluido para os outros, mas não é pré-requisito.

**Pronto quando:** o jogador A move o token atribuído a ele, o jogador B não consegue mover esse token (testado direto na API), o mestre vê o movimento ao vivo, e o movimento sobrevive a salvar e reabrir a sala.

## T5.7 Banco na mesma região da função e do Redis (P1, 2–3 h) — ✅ feita em 07/12/2026

**Resultado:**
- O projeto novo fica em us-east-1, com PostgreSQL 17.12 e pooler `aws-2-us-east-1`.
- A cópia trouxe as 16 tabelas com as contagens iguais. O RLS veio ativo nas 15 do `public`, e as migrações e sequências vieram iguais.
- As 3 variáveis foram trocadas na Vercel, em Production, Preview e Development, seguidas de redeploy.
- No `/api/health`, a mediana de 15 amostras ficou em 0,183 s, contra 0,185 s de uma rota sem banco. Antes, ele custava ~45 ms a mais.
- Os secrets do `vtt98se-ops` foram atualizados, e o backup já rodou no projeto novo.
- O projeto antigo (us-west-2) fica pausado como reserva até 21/12/2026. No `.env`, as variáveis antigas ficaram como `OLD_SUPABASE_*`.

**Lições para restaurar num projeto Supabase** (o script ficou no scratchpad; a receita está aqui):
- O schema `public` já existe em projeto novo. Tire a criação dele da lista: `pg_restore -l banco.dump | grep -vE ' SCHEMA - public | COMMENT - SCHEMA public ' > lista` e depois `pg_restore -L lista --no-owner --no-privileges --exit-on-error`.
- Um `pg_restore` interrompido pode deixar o schema `drizzle` vazio para trás. Rode `drop schema if exists drizzle`, **sem** cascade, antes de tentar de novo.
- O `SUPABASE_POOLER_HOST` vem da opção **Session pooler** do modal *Connect*, e não do host direto `db.<ref>.supabase.co`. O host direto só responde em IPv6.
- O CA, Supabase Root 2021 CA, é o mesmo entre projetos.

**Plano original:**

**Motivo (medido em 07/12/2026, ver a T4.0 na FT1):**
- A função da Vercel roda em iad1 e o Upstash fica em us-east-1, mas o Supabase está em us-west-2.
- Cada consulta ao banco custa ~45 ms a mais, em série, em toda requisição com sessão.

**O que fazer:**
1. Criar um projeto Supabase novo em **us-east-1**, no plano Free. A conta comporta 2 projetos grátis [verificar].
2. Restaurar o último backup da T5.3 (`pg_restore --no-owner`, schemas `public` e `drizzle`) e conferir as contagens.
3. Conferir que o RLS veio ativo e que `drizzle.__drizzle_migrations` está igual.
4. Atualizar na Vercel (Production, Preview e Development) e no `.env`: `SUPABASE_URL`, `SUPABASE_PASSWORD`, `SUPABASE_POOLER_HOST` e `SUPABASE_KEY`.
5. Atualizar os secrets do `vtt98se-ops`: host, ref, senha e CA (o CA costuma ser o mesmo).
6. Janela curta de manutenção:
   - parar as escritas;
   - fazer um dump final;
   - restaurar o dump no projeto novo;
   - trocar as variáveis;
   - fazer o redeploy;
   - conferir `/api/health` e um login.
7. Manter o projeto antigo pausado por 2 semanas e depois apagar.

As sessões do better-auth estão na tabela `session` e vão junto, então ninguém precisa entrar de novo.

**Pronto quando:** o tempo até o primeiro byte de `/api/health` ficar igual ao de uma rota sem banco (±10 ms), e o login, as salas e o backup funcionarem no projeto novo.

## Fora deste guia

- **Fase 9 do rework da interface (VTT98CE, versão para celular):** continua em espera. A T2.6 alimenta a decisão com a lista de pendências do celular.
- **Mudança de arquitetura do tempo real** (WebSocket nativo nas Functions da Vercel, Supabase Realtime): só se a T5.6 indicar.
