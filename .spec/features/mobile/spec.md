<!-- onp-spec:documentation-contract=v1 -->

# Spec: Mobile

> feature: mobile
> status: em-implementacao

## Contexto

Quem chega ao VTT 98 SE pelo celular (jogador com o link da sala, ou mestre num tablet) hoje encontra uma interface feita para mouse e teclado. A pesquisa ([research.md](research.md)) levantou 80 pontos, dos quais 8 impedem usar. Esta spec define, em critérios observáveis, o que muda. Os critérios estão em ondas: **Onda 0** é o mínimo para jogar (FT6/T2.6 do plano de preparação); as demais são melhorias posteriores (Fase 9 do rework). Telas de referência: 360×640 (retrato), 640×360 (paisagem), 768×1024 (tablet), com Chrome no Android e Safari no iOS.

## Histórias

### US-001 — Base de toque e tela do celular (Onda 0/1)

Como pessoa usando o celular, quero que o app reconheça a tela de toque e use a tela inteira com segurança, para que nada fique escondido sob a barra do navegador, o entalhe ou o indicador do iPhone.

#### AC-001 — O app reconhece que está em tela de toque ou pequena

- **Dado** uma tela com ponteiro de toque ou área de trabalho menor que 768 px
- **Quando** o desktop carrega e quando o aparelho é girado
- **Então** o corpo da página recebe a marca de "toque/celular" e a perde ao voltar a uma tela grande com mouse (classe `is-touch`/`is-mobile` na `body.desktop-mode`)

#### AC-002 — A área de trabalho ocupa a tela sem cortes

- **Dado** um iPhone com indicador inferior ou um Android com barra de endereço retrátil
- **Quando** o desktop é aberto
- **Então** a barra de tarefas fica inteira acima do indicador, a página não rola nem recarrega ao puxar, e o teclado virtual não esconde o campo em edição (viewport com `viewport-fit=cover`, `dvh`, `env(safe-area-inset-*)`, `overscroll-behavior: none`)

#### AC-003 — Botões e itens são fáceis de tocar

- **Dado** uma tela de toque
- **Quando** a pessoa usa barra de tarefas, botão Iniciar, itens de menu, botões da barra de título, caixas de seleção, fechar do Lightbox e links do rodapé
- **Então** cada um tem área tocável de pelo menos 40 × 40 px, sem mudar o tamanho da fonte (que segue a grade de 16 px)

#### AC-004 — A escala da interface não borra a fonte no celular

- **Dado** um celular com densidade de pixels fracionária (por exemplo 2,625)
- **Quando** a escala "automática" é calculada
- **Então** a escala efetiva é 1 (ou um degrau inteiro), as opções 1,5 e 2 só aparecem se a área de trabalho ficar com pelo menos 320 px de largura, e o desenho e o ping no mapa caem onde o dedo tocou

### US-002 — Janelas, menus e barra de tarefas cabem na tela (Onda 0/2)

Como pessoa no celular, quero que toda janela, menu e a barra de tarefas caibam na tela, para que eu alcance todos os botões.

#### AC-005 — Toda janela abre inteira na tela pequena

- **Dado** uma tela de 360×640 ou 640×360
- **Quando** qualquer app abre (inclusive os de tamanho fixo: assistente de sala, configurações, conta)
- **Então** a janela fica dentro da área de trabalho, o conteúdo rola por dentro se for maior, e os botões do rodapé podem ser tocados

#### AC-006 — Girar o aparelho reajusta as janelas

- **Dado** janelas abertas em retrato
- **Quando** o aparelho é girado para paisagem e de volta
- **Então** nenhuma janela fica com borda ou botão fora da tela, e a janela maximizada continua maximizada

#### AC-007 — Menus e Iniciar cabem em tela pequena

- **Dado** uma tela de 640×360 com 10 janelas abertas
- **Quando** a pessoa abre o menu Iniciar e o submenu Programas
- **Então** todos os itens podem ser alcançados (menu rola ou o submenu abre embaixo do pai), nenhum submenu cobre o item que o abriu, e todas as janelas continuam acessíveis na barra de tarefas

#### AC-008 — A barra de menus da janela não consome a tela

- **Dado** uma janela de editor numa tela de 360 px
- **Quando** ela abre
- **Então** a barra de menus ocupa uma linha só (menus recolhidos num botão ou rolagem horizontal)

### US-003 — Tudo que o mouse faz tem um jeito no toque (Onda 2)

Como pessoa no celular, quero alcançar sem mouse e sem teclado o que o desktop oferece por clique duplo, botão direito, hover e atalhos.

#### AC-009 — Um toque abre pasta e ícone

- **Dado** uma tela de toque com a área de trabalho ou uma pasta aberta
- **Quando** a pessoa toca uma vez num ícone ou item
- **Então** ele abre, sem precisar de toque duplo e sem o zoom de toque duplo do navegador

#### AC-010 — Pressão longa abre o menu de contexto

- **Dado** uma tela de toque
- **Quando** a pessoa mantém o dedo por cerca de 500 ms sobre um botão da barra de tarefas, um item de pasta, um token ou um desenho, sem mover mais que o limiar
- **Então** abre o mesmo menu que o botão direito abriria, perto do dedo e dentro da tela; mover o dedo antes cancela

#### AC-011 — As dicas aparecem sem hover

- **Dado** uma tela de toque
- **Quando** a pessoa toca um selo de status, um botão só com ícone ou o botão de uma janela na barra de tarefas
- **Então** o nome ou a descrição aparece por alguns segundos (ou existe um rótulo visível), sem depender de `title`/`mouseenter`

#### AC-012 — Funções de teclado têm botão ou menu

- **Dado** uma tela de toque e sem teclado
- **Quando** a pessoa quer Ajuda (F1), alternar janelas (Alt+W), salvar, renomear, excluir, desfazer, sair da ferramenta ou tela cheia
- **Então** cada uma tem item de menu, botão ou entrada no menu Iniciar (tela cheia aparece para todos, exceto onde o navegador não suporta), e o som do sistema toca depois do primeiro toque no iOS

### US-004 — Mapa e tokens com os dedos (Onda 0/3)

Como jogador ou mestre no celular, quero mexer no mapa e nos tokens com os dedos, para jogar sem mouse.

#### AC-013 — Pinça aproxima e afasta o mapa

- **Dado** o mapa da sala ou do editor aberto num celular
- **Quando** a pessoa faz pinça com dois dedos
- **Então** o mapa aumenta ou diminui em torno do ponto entre os dedos, a página não dá zoom, e o campo de zoom na barra de status acompanha

#### AC-014 — Dois dedos movem o mapa, mesmo com ferramenta de desenho

- **Dado** uma ferramenta de desenho ativa
- **Quando** a pessoa arrasta com dois dedos
- **Então** o mapa se move, o traço em andamento é descartado e nada é desenhado

#### AC-015 — Um dedo move token ou mapa, e toque curto seleciona

- **Dado** o mapa aberto
- **Quando** a pessoa toca sem se mover mais que o limiar de toque, ou arrasta um token, ou arrasta o fundo
- **Então** o toque curto seleciona (ou desmarca), o arrasto de token move só o token, o arrasto do fundo move o mapa, e um segundo dedo durante um arrasto de token não faz o mapa pular

#### AC-016 — Um gesto interrompido não deixa nada preso

- **Dado** um arrasto, um traço ou uma pinça em andamento
- **Quando** o sistema cancela o gesto (notificação, gesto de borda, troca de app)
- **Então** a prévia some, a câmera e o token ficam onde estavam, e o próximo toque começa limpo

#### AC-017 — Token e alças são fáceis de pegar

- **Dado** uma tela de toque
- **Quando** um token é selecionado
- **Então** as âncoras de redimensionar e girar têm pelo menos 24 px, a alça de escala da cena tem área de 40 px, as barras de atributo têm pelo menos 28 px de altura com botões − e + visíveis sem passar o mouse, e o nome dos selos de status aparece ao tocar

#### AC-018 — O menu do token e dos desenhos é alcançável no toque

- **Dado** a sala aberta por um mestre ou por um visitante
- **Quando** a pessoa usa pressão longa num token ou toca no botão "Mais ações" da barra de seleção
- **Então** abre o menu com virar, girar, remover, configurar (mestre) ou abrir documento e denunciar imagem (visitante), e dois toques rápidos no token abrem o documento

#### AC-019 — Cada toque dispara uma ação só

- **Dado** a ferramenta Apontar, Balde ou Conta-gotas
- **Quando** a pessoa toca uma vez
- **Então** a ação acontece uma vez (um ping enviado, uma cor aplicada), sem o mouse "fantasma" duplicar

#### AC-020 — As ferramentas de desenho cabem e funcionam em 360 px

- **Dado** uma tela de 360×640
- **Quando** o mestre abre as ferramentas de desenho
- **Então** a caixa de ferramentas vira uma barra horizontal rolável (ou painel recolhível) com botões de pelo menos 40 px, ocupa no máximo 20% da altura, há um botão para usar a cor secundária e um para "proporcional", e o texto digitado é confirmado por um botão OK sem recentrar o mapa

### US-005 — Jogar na sala pelo celular (Onda 0)

Como jogador que recebeu o link pelo WhatsApp, quero entrar na sala, ver o mapa, rolar dados e abrir documentos pelo celular.

#### AC-021 — Entrar pelo link e ver o mapa em até 15 segundos

- **Dado** um jogador novo com o link de uma sala sem senha, num celular em rede 4G simulada
- **Quando** ele abre o link
- **Então** vê o mapa em menos de 15 s; o último nome usado em qualquer sala (`vtt98_nome`) já vem preenchido; um único botão "Entrar" conclui; e o texto de espera diz "Aguardando o mestre aprovar. Você pode fechar e voltar com o mesmo link."

#### AC-022 — O diálogo de nome funciona com o teclado aberto

- **Dado** o diálogo de nome ou de senha da sala num celular
- **Quando** o teclado virtual está aberto
- **Então** o campo e o botão Entrar continuam visíveis; o campo não abre o teclado sozinho em tela de toque; e o diálogo não aparece dentro de uma segunda moldura de janela

#### AC-023 — Rolar um dado e ver o resultado

- **Dado** um jogador na sala em 360×640
- **Quando** ele abre o rolador, escolhe um dado e toca em rolar
- **Então** o resultado aparece (rolador e Joey legíveis), os controles têm pelo menos 40 px, e o mapa continua alcançável pela barra de tarefas

#### AC-024 — Abrir um documento e dar zoom nele

- **Dado** um token ou um documento da sala com imagem
- **Quando** o jogador abre o documento
- **Então** o visualizador abre maximizado e a pinça aproxima e afasta a imagem

#### AC-025 — Voltar do segundo plano atualiza a sala

- **Dado** um jogador que deixou a aba em segundo plano por mais de 1 minuto
- **Quando** volta à aba ou a rede volta
- **Então** em até 5 s a sala mostra o estado atual (posições, iniciativa, rolagens), e a barra de status mostra "Reconectando…" enquanto não houver conexão

#### AC-026 — Uma conexão parada é refeita sozinha

- **Dado** uma sala aberta cuja conexão em tempo real parou de enviar mensagens (inclusive o sinal de vida)
- **Quando** passam 45 s sem nenhuma mensagem
- **Então** a conexão é fechada e refeita, e o estado atual é buscado de novo

#### AC-027 — O mestre não perde o que editou ao sair

- **Dado** um mestre com mudanças ainda não salvas na sala ou no editor
- **Quando** a aba vai para segundo plano ou a página é descartada (`visibilitychange` oculto/`pagehide`)
- **Então** as mudanças pendentes são salvas, ou a pessoa é avisada ao voltar

### US-006 — Desempenho no celular (Onda 4)

Como pessoa com celular de entrada e rede móvel, quero que o mapa e as páginas carreguem e rolem sem travar.

#### AC-028 — Mapa grande não trava o celular

- **Dado** um mapa de 4096 px com 30 tokens num aparelho de referência (Q-007)
- **Quando** a pessoa move e dá zoom por 5 s
- **Então** a média fica em pelo menos 30 quadros por segundo e a aba não é recarregada por falta de memória (resolução do canvas limitada a densidade 2, imagens de tintura reduzidas ao tamanho exibido, zoom sem recalcular tudo a cada passo)

#### AC-029 — O site público não usa o filtro sem serrilhado no celular

- **Dado** uma tela de toque ou menor que 768 px
- **Quando** uma página longa do site (privacidade) é rolada
- **Então** não há áreas em branco nem queda de quadros, e o filtro `no-aa` não é aplicado ao contêiner inteiro (decisão de marca em Q-005)

#### AC-030 — Fontes leves e sem salto

- **Dado** o primeiro acesso ao site ou ao login em rede móvel
- **Quando** a página carrega
- **Então** as fontes usadas chegam em `woff2` (sem TTF no caminho do site/login), com pré-carregamento da fonte principal, e o texto não muda de lugar ao trocar de fonte

#### AC-031 — Imagens e avisos cabem na rede e na tela

- **Dado** um celular em rede móvel
- **Quando** a pessoa abre o site, amplia uma captura ou abre o desktop
- **Então** a captura ampliada vem em AVIF/WebP (não PNG de até 1,8 MB), o papel de parede de 556 KB não é baixado em tela de toque, o desktop mostra "Carregando…" antes de hidratar, e o aviso de medição fica ancorado embaixo, sem cobrir mais de 25% da altura

### US-007 — Instalar, entrar e navegar pelo site no celular (Onda 5)

Como pessoa chegando pelo celular, quero instalar o app, fazer login e ler as páginas sem tropeçar.

#### AC-032 — O app pode ser instalado na tela inicial

- **Dado** o site aberto no Chrome do Android ou no Safari do iOS
- **Quando** a pessoa escolhe instalar ou "Adicionar à tela de início"
- **Então** abre em tela cheia (`display: standalone`) no `/dashboard`, com nome, ícones 192/512 e ícone maskable corretos, cor de tema do desktop e ícone do iOS, sem cache de `/api/**` nem `/rooms/**`

#### AC-033 — Login com e-mail e senha é confortável no celular

- **Dado** a tela de login ou cadastro em 360 px
- **Quando** a pessoa toca no campo de e-mail
- **Então** o teclado de e-mail aparece sem maiúscula nem autocorreção, os rótulos ficam acima dos campos, os botões se empilham com o principal no topo, e o teclado não abre sozinho ao carregar

#### AC-034 — Navegadores embutidos recebem aviso em vez de erro

- **Dado** a página aberta dentro do Instagram, Facebook, TikTok, WhatsApp ou similar
- **Quando** a pessoa vê o login ou o link de uma sala
- **Então** o botão do Google (e do Facebook) fica desabilitado com o aviso "Abra no navegador (Chrome/Safari) para entrar com Google", e e-mail e senha continuam disponíveis; no link de sala aparece "Abrir no navegador"; `disallowed_useragent` mostra mensagem clara

#### AC-035 — Nenhuma página pública estoura a largura de 360 px

- **Dado** uma tela de 360 px
- **Quando** a pessoa abre início, sobre, privacidade, termos, erro, desligar, login e cadastro
- **Então** nenhuma tem rolagem horizontal da página (largura do conteúdo ≤ largura da janela), os textos de "Desligar" quebram dentro da tela, o bloco do Dicey se reorganiza e a captura ampliada pode ser rolada ou aberta em nova aba

#### AC-036 — O aviso de medição nunca cobre o conteúdo

- **Dado** uma tela de 360×640 ou 640×360 na primeira visita, em qualquer página (desktop, sala, login, desligar)
- **Quando** o aviso de medição aparece
- **Então** ele é uma faixa compacta de uma ou duas linhas encostada acima da barra de tarefas (ou no rodapé da página), com botões "OK" e "Não permitir medição" de pelo menos 40 px, não cobre diálogos nem ícones da área de trabalho, e o botão "Entrar" do diálogo de nome da sala fica tocável sem dispensar o aviso (achado M-OBS-1 da pesquisa)

## Fora de escopo

- Aplicativo nativo (iOS/Android) e lojas de aplicativos.
- Layout móvel separado, sem janelas (estratégia 2 da pesquisa): decisão da Fase 9 (VTT98CE).
- Modo offline e service worker que guarde `/api/**`, salas ou páginas SSR.
- Edição completa de cenas e desenho no celular em retrato (mestre usa tablet ou computador; ver ASM-002), além do que as ondas 3 já cobrem.
- Voz, vídeo e chat.
- Mudar a fonte Pixel Operator ou a regra da grade de 16 px.

## Suposições

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-001 | Alvos: Chrome no Android e Safari no iOS de 2025–2026, telas a partir de 360 px de largura | aberta | — |
| ASM-002 | O público que importa primeiro é o **jogador** (FT6/T2.6); o mestre edita em computador ou tablet | aberta | — |
| ASM-003 | Nenhum service worker offline: a sala é tempo real (SSE + Redis) e cache errado quebraria o login | aberta | — |
| ASM-004 | Os 80 achados vêm de leitura de código; os marcados "verificar" podem não se confirmar em aparelho | aberta | — |
| ASM-005 | A fonte e a grade de 16 px ficam; só o layout muda para telas pequenas | aberta | — |
| ASM-006 | O repositório não tem test runner (CLAUDE.md); os critérios de tela exigem um (ver Q-001) | confirmada | Playwright + `node --test` (Q-001); T-001 cria a infra |
| ASM-007 | Alvo mínimo de toque de 40 px (e não 44 px) é suficiente com a área tocável expandida | confirmada | Cliente escolheu 40 px (Q-004) |

## Perguntas em aberto

| ID | Pergunta | Status | Resposta |
|---|---|---|---|
| Q-001 | Qual infraestrutura de testes adotar para provar os critérios de tela? (recomendação: Playwright para viewport e toque, mais `node --test` para lógica pura; o P-001 exige prova executável) | respondida | **Playwright (Chromium com emulação de celular) para viewport/toque + `node --test` para lógica pura.** Resposta do cliente em 29/12/2026 (escolha da opção recomendada). |
| Q-002 | Estratégia de casca: adaptar a casca Win98 para toque (recomendada), layout móvel separado ou só PWA? | respondida | **Adaptar a casca Win98 para toque** (alternativa A). Cliente, 29/12/2026. |
| Q-003 | Bloquear o zoom de página (`user-scalable=no`) ou manter o zoom do navegador e só impedir no mapa com `touch-action`? (recomendação: não bloquear, por acessibilidade) | respondida | **Zoom de página liberado fora do mapa**; no canvas `touch-action:none` e pinça própria. Cliente, 29/12/2026. |
| Q-004 | O alvo de toque é 40 px ou 44 px? | respondida | **40 px** de alvo mínimo em telas de toque. Cliente, 29/12/2026. |
| Q-005 | Aceitar perder o visual sem serrilhado (`no-aa`) no site em celulares em troca de desempenho? | aberta | **Adiada** (fora da Onda 0): Fora da Onda 0 (T-023). Decidir ao iniciar a Onda 4. |
| Q-006 | Instalar como PWA (manifest) já na FT6 ou depois? E vale um service worker só de ativos estáticos? | aberta | **Adiada** (fora da Onda 0): Fora da Onda 0 (T-025). Decidir ao iniciar a Onda 5. |
| Q-007 | Quais aparelhos de referência e metas (quadros/s, memória, tempo até o mapa) valem para o aceite? | respondida | **360×640 Android (Chrome) e 390×844 iPhone (Safari)**; meta da Onda 0: entrar na sala e rolar dado sem zoom nem rolagem horizontal. Métricas de quadros/memória ficam para a Onda 3. Cliente, 29/12/2026. |
| Q-008 | Esta feature **toca a decisão anterior** do plano de preparação de deixar a Fase 9 (VTT98CE) em espera e corrigir "só o que impede jogar" na FT6/T2.6. Aprova usar a Onda 0 como T2.6 e as ondas 1–5 como Fase 9, ou antecipar mais itens? | respondida | **Só a Onda 0 agora**, como T2.6 do plano de preparação; ondas 1–5 continuam como Fase 9 em espera. Cliente, 29/12/2026. |
| Q-009 | Pesquisar como concorrentes tratam o mobile (não feito)? | aberta | **Adiada** (fora da Onda 0): Não pesquisado; sem efeito na Onda 0. |
| Q-010 | Registrar o tipo de aparelho (toque/desktop, faixa de largura) nos eventos de sala? Exigiria entrada no catálogo e linha no §3.2 da política de privacidade | aberta | **Adiada** (fora da Onda 0): Fora da Onda 0; exigiria entrada no catálogo e §3.2 da política. |

## Documentos relacionados

[PRD](prd.md) · [ADR](adr.md) · [TDD](design.md) · [Tarefas](tasks.md) · [Pesquisa](research.md)
