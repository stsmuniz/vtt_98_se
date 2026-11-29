---
title: Dados e iniciativa
order: 9
icon: dice
description: Como rolar dados e organizar a ordem de turnos durante a sessão.
---

## Rolador de dados

O **Rolador de Dados** fica na área de trabalho, em **Iniciar > Programas > Acessórios**. Dentro da sala, o menu **Ferramentas** e a barra de ferramentas abrem o rolador da sala. É uma janela comum: você pode deixá-la aberta ao lado da sala durante o jogo.

As rolagens usam a biblioteca de notação de dados **rpg-dice-roller**. A janela tem quatro abas, e **Rolar** rola o que a aba ativa descreve: a linha **Rolar:**, logo acima do botão, mostra a notação exata.

### Aba Dados

- **Escolha o dado** — d2, d4, d6, d8, d10, d12, d20, d100 ou **Fudge** (dado Fate: -1, 0 ou +1, exibido como -, 0 e +).
- **Qtde** — quantos dados rolar.
- **Mod (+/-)** — um número somado ao total; use um valor negativo para subtrair.
- **Rolagem** — **Soma** (uma rolagem só) ou **Separado** (cada grupo de dados é rolado e totalizado à parte, por exemplo `2d20: 26` e `1d100: 48`; o Mod vale para cada um).
- **Adicionar dado** — põe o dado e a quantidade numa lista, para misturar tipos de dado (veja abaixo).

### Aba Opções

Modificadores aplicados aos dados da aba Dados:

- **Manter** — manter só os maiores ou os menores dados, ou descartar os maiores ou os menores; o número ao lado diz quantos. Ex.: 4d6 mantendo os 3 maiores, ou 2d20 mantendo o maior (vantagem).
- **Explodir** — quando o dado tira o máximo (ou o valor em **em >=**), rola outro: **Explodir** soma o novo dado à parte, **Composto** soma no mesmo dado e **Penetrante** soma o novo dado com -1.
- **Rerrolar** — rola de novo os dados que tiraram o valor em **se <=** ou menos: **Até passar** repete até sair um valor maior, **Uma vez** rola só mais uma vez.
- **Repetidos** — rerrola dados com valor repetido.
- **Limites** — **mín.** e **máx.** de cada dado: valores fora disso passam a valer o limite.
- **Sucessos** — em vez de somar, conta quantos dados chegaram ao alvo (**>=**); cada dado em **falha <=** desconta um sucesso.
- **Críticos** — só marca os dados (crítico ou falha crítica) na exibição; não muda o total.
- **Ordenar** — mostra os dados em ordem crescente ou decrescente.

**Restaurar padrões** desliga todas as opções.

### Aba Presets

Testes prontos de sistemas populares que precisam de configuração. Escolha o sistema e o teste em **Sistema**, preencha os campos (atributo, parada, dificuldade...) e clique em **Rolar**; a descrição abaixo dos campos resume a regra. Os presets disponíveis:

- **D&D 5e / d20** — teste, ataque ou resistência (com vantagem/desvantagem e margem de crítico, que também serve para Tormenta20 e Pathfinder) e geração de atributos (4d6, descarta o menor).
- **Ordem Paranormal** — teste de perícia (d20 por ponto de atributo, fica o maior; atributo 0 rola 2d20 e fica o menor; bônus de treinamento).
- **World of Darkness** — parada clássica (V20/M20/W20, com especialização e Força de Vontade), Chronicles of Darkness (10/9/8-again, rote e dado de chance) e Vampiro 5ª edição (dados de Fome).
- **Shadowrun** (acertos em 5+, com Edge), **Year Zero Engine** (dados de base, perícia e equipamento) e **Blades in the Dark** (fica o maior d6; 0 dados rola 2d6 e fica o menor).
- **Fate**, **GURPS** (o resultado é a margem de sucesso), **Call of Cthulhu 7e** (dados bônus e de penalidade), **Savage Worlds** (dado selvagem), **Powered by the Apocalypse** e **Daggerheart** (Esperança e Medo).

Cada preset lembra os valores que você preencheu enquanto a janela estiver aberta; **Restaurar padrões** volta aos valores iniciais. **Editar na aba Notação** leva a notação do preset para a aba Notação, para ajustar à mão.

### Aba Notação

Com esta aba aberta, **Rolar** (ou Enter no campo) rola a **notação personalizada** que você escrever, com tudo o que a biblioteca entende. **Copiar das abas Dados/Opções** traz a notação montada nas outras abas como ponto de partida, e um clique duplo numa rolagem do **Histórico** copia a notação dela para cá. Exemplos:

- `2d6+1d8+3` — soma dados e números; também valem `-`, `*`, `/` e parênteses.
- `d%` e `dF` — percentil (d100) e Fudge.
- `4d6kh3`, `2d20kl1` — manter os maiores/menores; `dh` e `dl` descartam.
- `3d6!`, `3d6!!`, `3d6!p` — explodir, composto e penetrante; `3d6!>=5` explode em 5 ou mais.
- `4d6r<=2`, `4d6ro<2` — rerrolar (`ro` = uma vez).
- `5d10>=8f<=1` — conta sucessos e falhas.
- `1d20cs>=19cf<=2` — marca crítico e falha crítica.
- `4d6u`, `4d6min2max5`, `4d6sd` — sem repetidos, limites, ordenar.
- `{2d6, 1d8}kh1` — grupo: fica só a sub-rolagem de maior total.
- `floor(3d6/2)` — funções: `floor`, `ceil`, `round`, `abs`, `min`, `max`, entre outras.
- `1d20 [ataque] + 5` — uma descrição entre colchetes logo depois do dado.
- `1d20+5; 2d6+3` — o ponto e vírgula separa rolagens com totais próprios, como no Separado.

Limites: até 200 caracteres, 10 rolagens separadas por `;`, 200 dados no total, dados de até 10000 faces e 5000 dados sorteados contando explosões e rerrolagens. Se a notação tiver um erro, uma mensagem diz onde.

### Opções comuns às três abas

- **d2 como cara ou coroa** — o d2 mostra **Cara** (1) ou **Coroa** (2) em vez do número. Com vários d2, o resultado conta quantas caras e coroas saíram.
- **Rolagem escondida** — só para o mestre, na sala (veja Histórico).

Ao rolar, abre a janela **Resultado da Rolagem**: os dados aparecem lado a lado, com o valor de cada um, e o total na linha de baixo. Dados que não contaram (descartados, ou substituídos numa rerrolagem) aparecem em cinza, e as marcas dos modificadores vêm ao lado do valor: `!` explodiu, `r` rerrolado, `u` repetido, `*` sucesso, `_` falha que desconta um sucesso, `**` crítico, `__` falha crítica, `^` e `v` limite mínimo e máximo. Pare o mouse sobre um dado para ver o que cada marca significa. Nas rolagens que contam sucessos (opção **Sucessos** ou `>=` logo depois do dado, como `7d10>=8`), o número de cada dado é pintado: **verde** para sucesso, **preto** para falha e **vermelho** para falha crítica, e os dados que falharam (inclusive a falha crítica) ficam em preto-e-branco. Contam como falha crítica os dados que descontam sucesso (**Sucessos falha <=** ou `f`, por exemplo o 1 em `4d10>=6f<=1`) e os marcados com **Críticos falha <=** ou `cf`. Em qualquer rolagem, inclusive as somadas, os dados marcados em **Críticos** (ou `cs`/`cf`, por exemplo `1d20cs>=20cf=1`) também têm o número destacado: **azul** para crítico e **vermelho** para falha crítica. Clique numa rolagem do **Histórico** para vê-la de novo.

### Histórico

Existem dois roladores independentes, cada um com o seu histórico: o **Rolador de Dados** da área de trabalho (Iniciar > Programas > Acessórios) é sempre pessoal, e o **Dados da Sala**, aberto pelo menu **Ferramentas** ou pela barra de ferramentas dentro da sala, é o da sala. Rolar num não aparece no outro, e os dois podem ficar abertos ao mesmo tempo.

- **Fora de uma sala**, o histórico é só seu e some quando você recarrega a página ou encerra a sessão. **Limpar Histórico** apaga na hora.
- No menu **Configurações** do Rolador de Dados (fora da sala), você escolhe como o resultado aparece: **Janela de resultado**, **Joey** ou **Nenhum**. A escolha fica salva neste navegador. Dentro da sala quem decide é o mestre.
- **Dentro de uma sala**, todas as rolagens de todos entram no histórico da sala, com o nome de quem rolou (o nome com que a pessoa entrou na sala, único e confirmado pelo servidor), e o resultado aparece para todos. O histórico é apagado quando o mestre **fecha a sala**.
- O mestre vê o botão **Limpar Histórico** também dentro da sala: ele apaga o histórico para todos.
- Em **Arquivo > Configurações de Sala**, o mestre escolhe como o resultado aparece para todos: **Janela de resultado**, **Joey** (o mascote aparece com um balão com o resultado e o botão **Nova rolagem**) ou **Nenhum** (só o histórico). Clicar numa rolagem do histórico sempre abre a janela de resultado.
- Cada jogador só pode rolar **uma vez a cada 5 segundos** na sala. Depois de rolar, o botão **Rolar** mostra a contagem ("Aguarde 3s") e volta sozinho. O mestre não tem esse limite. Fora da sala, no rolador pessoal, também não há espera.
- Em **Configurações de Sala**, o mestre pode desmarcar **Permitir outros jogadores rolarem dados**: nesse caso só ele rola na sala, e para os jogadores o botão **Rolar** fica desativado.
- O mestre pode marcar **Rolagem escondida**: ela entra no histórico dele, mas os jogadores não a veem nem recebem o resultado.

### Misturando tipos de dado

Para combinar dados diferentes numa só rolagem (por exemplo, 2d6 junto com 1d8), escolha o dado e a quantidade na aba **Dados** e clique em **Adicionar dado**; ele entra numa lista, onde também pode ser removido. Repita para cada tipo (até 10 grupos).

Enquanto a lista estiver vazia, **Rolar** usa a Qtde e o dado visíveis na tela. Assim que houver pelo menos um dado na lista, **Rolar** considera **somente** os dados da lista. As opções valem para cada grupo, e **Manter** olha todos os dados juntos: 2d6 e 1d8 mantendo o maior ficam `{2d6+1d8}kh1`.

## Iniciativa

Na sala, o mestre abre a janela **Iniciativa** pela barra de ferramentas ou pelo menu **Ferramentas**. Ela lista todos os tokens da sala, e a lista acompanha as mudanças: ao adicionar ou remover um token, a iniciativa se atualiza.

- Digite o **valor** de iniciativa de cada token.
- Use as **setas** ao lado de cada nome para subir ou descer um token na ordem.
- **Ordenar por valor** organiza a lista do maior para o menor valor, com os tokens sem valor no fim.
