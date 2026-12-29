// Testes de spec da feature mobile — gerados por onp-spec scaffold
import { test } from 'node:test';
import assert from 'node:assert/strict';

// US-001 — Base de toque e tela do celular (Onda 0/1)
test('AC-003: Botões e itens são fáceis de tocar @spec:AC-003', () => {
  // Dado: uma tela de toque
  // Quando: a pessoa usa barra de tarefas, botão Iniciar, itens de menu, botões da barra de título, caixas de seleção, fechar do Lightbox e links do rodapé
  // Então: cada um tem área tocável de pelo menos 40 × 40 px, sem mudar o tamanho da fonte (que segue a grade de 16 px)
  assert.fail('critério de aceite AC-003 ainda não provado — implemente este teste');
});

// US-001 — Base de toque e tela do celular (Onda 0/1)
test('AC-004: A escala da interface não borra a fonte no celular @spec:AC-004', () => {
  // Dado: um celular com densidade de pixels fracionária (por exemplo 2,625)
  // Quando: a escala "automática" é calculada
  // Então: a escala efetiva é 1 (ou um degrau inteiro), as opções 1,5 e 2 só aparecem se a área de trabalho ficar com pelo menos 320 px de largura, e o desenho e o ping no mapa caem onde o dedo tocou
  assert.fail('critério de aceite AC-004 ainda não provado — implemente este teste');
});

// US-002 — Janelas, menus e barra de tarefas cabem na tela (Onda 0/2)
test('AC-007: Menus e Iniciar cabem em tela pequena @spec:AC-007', () => {
  // Dado: uma tela de 640×360 com 10 janelas abertas
  // Quando: a pessoa abre o menu Iniciar e o submenu Programas
  // Então: todos os itens podem ser alcançados (menu rola ou o submenu abre embaixo do pai), nenhum submenu cobre o item que o abriu, e todas as janelas continuam acessíveis na barra de tarefas
  assert.fail('critério de aceite AC-007 ainda não provado — implemente este teste');
});

// US-002 — Janelas, menus e barra de tarefas cabem na tela (Onda 0/2)
test('AC-008: A barra de menus da janela não consome a tela @spec:AC-008', () => {
  // Dado: uma janela de editor numa tela de 360 px
  // Quando: ela abre
  // Então: a barra de menus ocupa uma linha só (menus recolhidos num botão ou rolagem horizontal)
  assert.fail('critério de aceite AC-008 ainda não provado — implemente este teste');
});

// US-003 — Tudo que o mouse faz tem um jeito no toque (Onda 2)
test('AC-009: Um toque abre pasta e ícone @spec:AC-009', () => {
  // Dado: uma tela de toque com a área de trabalho ou uma pasta aberta
  // Quando: a pessoa toca uma vez num ícone ou item
  // Então: ele abre, sem precisar de toque duplo e sem o zoom de toque duplo do navegador
  assert.fail('critério de aceite AC-009 ainda não provado — implemente este teste');
});

// US-003 — Tudo que o mouse faz tem um jeito no toque (Onda 2)
test('AC-010: Pressão longa abre o menu de contexto @spec:AC-010', () => {
  // Dado: uma tela de toque
  // Quando: a pessoa mantém o dedo por cerca de 500 ms sobre um botão da barra de tarefas, um item de pasta, um token ou um desenho, sem mover mais que o limiar
  // Então: abre o mesmo menu que o botão direito abriria, perto do dedo e dentro da tela; mover o dedo antes cancela
  assert.fail('critério de aceite AC-010 ainda não provado — implemente este teste');
});

// US-003 — Tudo que o mouse faz tem um jeito no toque (Onda 2)
test('AC-011: As dicas aparecem sem hover @spec:AC-011', () => {
  // Dado: uma tela de toque
  // Quando: a pessoa toca um selo de status, um botão só com ícone ou o botão de uma janela na barra de tarefas
  // Então: o nome ou a descrição aparece por alguns segundos (ou existe um rótulo visível), sem depender de `title`/`mouseenter`
  assert.fail('critério de aceite AC-011 ainda não provado — implemente este teste');
});

// US-003 — Tudo que o mouse faz tem um jeito no toque (Onda 2)
test('AC-012: Funções de teclado têm botão ou menu @spec:AC-012', () => {
  // Dado: uma tela de toque e sem teclado
  // Quando: a pessoa quer Ajuda (F1), alternar janelas (Alt+W), salvar, renomear, excluir, desfazer, sair da ferramenta ou tela cheia
  // Então: cada uma tem item de menu, botão ou entrada no menu Iniciar (tela cheia aparece para todos, exceto onde o navegador não suporta), e o som do sistema toca depois do primeiro toque no iOS
  assert.fail('critério de aceite AC-012 ainda não provado — implemente este teste');
});

// US-004 — Mapa e tokens com os dedos (Onda 0/3)
test('AC-017: Token e alças são fáceis de pegar @spec:AC-017', () => {
  // Dado: uma tela de toque
  // Quando: um token é selecionado
  // Então: as âncoras de redimensionar e girar têm pelo menos 24 px, a alça de escala da cena tem área de 40 px, as barras de atributo têm pelo menos 28 px de altura com botões − e + visíveis sem passar o mouse, e o nome dos selos de status aparece ao tocar
  assert.fail('critério de aceite AC-017 ainda não provado — implemente este teste');
});

// US-004 — Mapa e tokens com os dedos (Onda 0/3)
test('AC-018: O menu do token e dos desenhos é alcançável no toque @spec:AC-018', () => {
  // Dado: a sala aberta por um mestre ou por um visitante
  // Quando: a pessoa usa pressão longa num token ou toca no botão "Mais ações" da barra de seleção
  // Então: abre o menu com virar, girar, remover, configurar (mestre) ou abrir documento e denunciar imagem (visitante), e dois toques rápidos no token abrem o documento
  assert.fail('critério de aceite AC-018 ainda não provado — implemente este teste');
});

// US-004 — Mapa e tokens com os dedos (Onda 0/3)
test('AC-019: Cada toque dispara uma ação só @spec:AC-019', () => {
  // Dado: a ferramenta Apontar, Balde ou Conta-gotas
  // Quando: a pessoa toca uma vez
  // Então: a ação acontece uma vez (um ping enviado, uma cor aplicada), sem o mouse "fantasma" duplicar
  assert.fail('critério de aceite AC-019 ainda não provado — implemente este teste');
});

// US-004 — Mapa e tokens com os dedos (Onda 0/3)
test('AC-020: As ferramentas de desenho cabem e funcionam em 360 px @spec:AC-020', () => {
  // Dado: uma tela de 360×640
  // Quando: o mestre abre as ferramentas de desenho
  // Então: a caixa de ferramentas vira uma barra horizontal rolável (ou painel recolhível) com botões de pelo menos 40 px, ocupa no máximo 20% da altura, há um botão para usar a cor secundária e um para "proporcional", e o texto digitado é confirmado por um botão OK sem recentrar o mapa
  assert.fail('critério de aceite AC-020 ainda não provado — implemente este teste');
});

// US-005 — Jogar na sala pelo celular (Onda 0)
test('AC-027: O mestre não perde o que editou ao sair @spec:AC-027', () => {
  // Dado: um mestre com mudanças ainda não salvas na sala ou no editor
  // Quando: a aba vai para segundo plano ou a página é descartada (`visibilitychange` oculto/`pagehide`)
  // Então: as mudanças pendentes são salvas, ou a pessoa é avisada ao voltar
  assert.fail('critério de aceite AC-027 ainda não provado — implemente este teste');
});

// US-006 — Desempenho no celular (Onda 4)
test('AC-028: Mapa grande não trava o celular @spec:AC-028', () => {
  // Dado: um mapa de 4096 px com 30 tokens num aparelho de referência (Q-007)
  // Quando: a pessoa move e dá zoom por 5 s
  // Então: a média fica em pelo menos 30 quadros por segundo e a aba não é recarregada por falta de memória (resolução do canvas limitada a densidade 2, imagens de tintura reduzidas ao tamanho exibido, zoom sem recalcular tudo a cada passo)
  assert.fail('critério de aceite AC-028 ainda não provado — implemente este teste');
});

// US-006 — Desempenho no celular (Onda 4)
test('AC-029: O site público não usa o filtro sem serrilhado no celular @spec:AC-029', () => {
  // Dado: uma tela de toque ou menor que 768 px
  // Quando: uma página longa do site (privacidade) é rolada
  // Então: não há áreas em branco nem queda de quadros, e o filtro `no-aa` não é aplicado ao contêiner inteiro (decisão de marca em Q-005)
  assert.fail('critério de aceite AC-029 ainda não provado — implemente este teste');
});

// US-006 — Desempenho no celular (Onda 4)
test('AC-030: Fontes leves e sem salto @spec:AC-030', () => {
  // Dado: o primeiro acesso ao site ou ao login em rede móvel
  // Quando: a página carrega
  // Então: as fontes usadas chegam em `woff2` (sem TTF no caminho do site/login), com pré-carregamento da fonte principal, e o texto não muda de lugar ao trocar de fonte
  assert.fail('critério de aceite AC-030 ainda não provado — implemente este teste');
});

// US-006 — Desempenho no celular (Onda 4)
test('AC-031: Imagens e avisos cabem na rede e na tela @spec:AC-031', () => {
  // Dado: um celular em rede móvel
  // Quando: a pessoa abre o site, amplia uma captura ou abre o desktop
  // Então: a captura ampliada vem em AVIF/WebP (não PNG de até 1,8 MB), o papel de parede de 556 KB não é baixado em tela de toque, o desktop mostra "Carregando…" antes de hidratar, e o aviso de medição fica ancorado embaixo, sem cobrir mais de 25% da altura
  assert.fail('critério de aceite AC-031 ainda não provado — implemente este teste');
});

// US-007 — Instalar, entrar e navegar pelo site no celular (Onda 5)
test('AC-032: O app pode ser instalado na tela inicial @spec:AC-032', () => {
  // Dado: o site aberto no Chrome do Android ou no Safari do iOS
  // Quando: a pessoa escolhe instalar ou "Adicionar à tela de início"
  // Então: abre em tela cheia (`display: standalone`) no `/dashboard`, com nome, ícones 192/512 e ícone maskable corretos, cor de tema do desktop e ícone do iOS, sem cache de `/api/**` nem `/rooms/**`
  assert.fail('critério de aceite AC-032 ainda não provado — implemente este teste');
});

// US-007 — Instalar, entrar e navegar pelo site no celular (Onda 5)
test('AC-033: Login com e-mail e senha é confortável no celular @spec:AC-033', () => {
  // Dado: a tela de login ou cadastro em 360 px
  // Quando: a pessoa toca no campo de e-mail
  // Então: o teclado de e-mail aparece sem maiúscula nem autocorreção, os rótulos ficam acima dos campos, os botões se empilham com o principal no topo, e o teclado não abre sozinho ao carregar
  assert.fail('critério de aceite AC-033 ainda não provado — implemente este teste');
});

// US-007 — Instalar, entrar e navegar pelo site no celular (Onda 5)
test('AC-034: Navegadores embutidos recebem aviso em vez de erro @spec:AC-034', () => {
  // Dado: a página aberta dentro do Instagram, Facebook, TikTok, WhatsApp ou similar
  // Quando: a pessoa vê o login ou o link de uma sala
  // Então: o botão do Google (e do Facebook) fica desabilitado com o aviso "Abra no navegador (Chrome/Safari) para entrar com Google", e e-mail e senha continuam disponíveis; no link de sala aparece "Abrir no navegador"; `disallowed_useragent` mostra mensagem clara
  assert.fail('critério de aceite AC-034 ainda não provado — implemente este teste');
});

