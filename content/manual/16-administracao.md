---
title: Administração
order: 16
icon: computer
description: Ferramentas para administradores - usuários, moderação, denúncias, e-mail, avisos, estatísticas, funil, configuração do sistema e log de auditoria.
admin: true
---

A pasta **Administração** só aparece para contas com o papel de **administrador**. Abra-a em **Iniciar > Administração**. Toda ação que altera alguma coisa fica registrada no **Log de auditoria**, com data, autor e motivo.

O primeiro administrador é criado por quem mantém o sistema (script `scripts/make-admin.cjs`); os seguintes podem ser promovidos pelo app **Usuários**.

## Usuários

Lista todas as contas, com busca por nome ou e-mail e filtros (administradores, suspensos, e-mail não confirmado). Clique com o botão direito numa conta, ou abra as **Propriedades**, para:

- **Suspender conta**: a pessoa sai de todas as sessões e não consegue entrar até o fim do prazo (ou para sempre, sem prazo). Pode fechar também as salas abertas dela. O motivo é obrigatório.
- **Reativar conta**: desfaz a suspensão.
- **Encerrar sessões**: obriga a pessoa a entrar de novo em todos os navegadores.
- **Enviar e-mail de redefinir senha**: o mesmo e-mail de "Esqueci a senha". O administrador nunca vê nem define a senha de ninguém.
- **Marcar e-mail como confirmado** e **Reenviar e-mail de confirmação**, para quem não recebe o e-mail de cadastro.
- **Tornar administrador** / **Remover papel de administrador**. Ninguém muda o próprio papel, então sempre sobra ao menos um administrador.
- **Excluir conta**: apaga a conta e tudo o que ela tem, inclusive as imagens. Para confirmar, digite o e-mail da conta. Não há como desfazer.

Administradores não podem ser suspensos nem excluídos: remova o papel antes.

## Moderação

Mostra os tokens, documentos, cenários, cenas e salas de **todos** os usuários, do mais recente para o mais antigo - uma fila natural para revisar o que foi enviado. Escolha o tipo em **Tipo** e use **Miniaturas** para passar os olhos nas imagens. Pelo app Usuários, **Ver conteúdo** abre a Moderação só com os itens de uma conta.

- **Ver**: abre a imagem no Visualizador de imagens.
- **Dono**: abre as propriedades da conta dona do item.
- **Excluir**: pede o motivo e pode avisar o dono por e-mail. Excluir um cenário exclui também as cenas que o usam; excluir uma sala desconecta quem estiver nela. As imagens só são apagadas do armazenamento se nenhum outro item as usa.
- **Fechar sala** (salas): desconecta os jogadores sem apagar a sala; o mestre pode reabri-la.

## Denúncias

Quem está numa sala (com ou sem conta) pode usar **Ferramentas > Denunciar sala...** ou clicar com o botão direito numa imagem da mesa e escolher **Denunciar imagem...**. As denúncias chegam aqui, com o motivo, a mensagem, a sala e o dono denunciado.

Daqui você abre a imagem, as propriedades do denunciado e a Moderação dele, fecha a sala e marca a denúncia como **Resolvida** ou **Descartada** (com uma nota opcional). **Reabrir** volta a denúncia para a lista de abertas.

## E-mail

Escreve um e-mail para uma ou mais contas (até 50 por envio). Use **Adicionar...** para escolher os destinatários, ou **Enviar e-mail** a partir do app Usuários.

O modelo é fixo: o e-mail começa com "Olá, (nome)!" e termina com a assinatura e o rodapé do VTT 98 SE. Você escreve só o **assunto** e o **texto do meio**, em texto simples - uma linha em branco separa parágrafos, e **{nome}** vira o nome de cada destinatário. A aba **Visualizar** mostra o e-mail como ele vai chegar; a aba **Enviados** mostra o histórico e permite reaproveitar um texto.

## Avisos

Avisos do sistema aparecem numa caixa de mensagem para quem abre a área de trabalho, uma vez por navegador. Cada aviso tem título, texto, tipo e período (início e fim; sem fim, fica valendo até ser encerrado). Avisos de **Atenção** aparecem também para os visitantes das salas - use-os para manutenção.

## Estatísticas

Totais de contas (confirmadas, ativas nos últimos 7 dias, novas, suspensas), de conteúdo e de salas abertas, denúncias abertas e um gráfico de cadastros por dia nos últimos 30 dias.

## Funil

Medição de uso das últimas 8 semanas, de segunda a domingo (horário de Brasília). A linha da semana atual ainda está em andamento. Cada linha mostra:

- **Cadastros**: contas criadas.
- **Mestres com sala** e **Convidaram**: contas diferentes que criaram uma sala ou copiaram o link de convite.
- **Salas com visitante**: salas diferentes em que alguém além do mestre entrou.
- **Sessões qualificadas**: sessões de jogo com 30 minutos de 2 ou mais pessoas conectadas, mestre incluído.
- **Mestres ativos**: mestres com 2 ou mais sessões qualificadas nos 14 dias até o fim da semana.
- **Até a 1ª ação**: mediana do tempo entre o cadastro e a primeira ação (mexer na mesa, rolar dados, enviar imagem ou criar sala). Entre parênteses, quantos dos cadastrados na semana já agiram.
- **Visitantes no celular**: fatia das entradas de convidados feitas pelo celular.

Embaixo da tabela fica a **Origem dos cadastros** no período: a campanha (utm_source), o parceiro (ref), o site de onde a pessoa veio ou "direto".

As contas internas ficam de fora por padrão: os administradores e as contas listadas no servidor. Para incluí-las, marque **Incluir contas internas**. **Exportar CSV** salva a tabela e as origens num arquivo que abre em qualquer planilha.

## Configuração do Sistema

Liga e desliga partes do sistema na hora, sem publicar uma versão nova, para conter abuso ou uma cota de serviço perto do fim. Tem três abas; as mudanças das abas Geral e Inicializar só valem ao clicar em **Aplicar** ou **OK** (**Cancelar** descarta).

**Geral** escolhe o modo de inicialização:

- **Inicialização normal**: tudo ligado.
- **Inicialização de diagnóstico**: desliga de uma vez o envio de imagens, os novos cadastros e a medição de uso. As salas ao vivo e a criação de salas continuam, para não derrubar quem está jogando. É o botão de pânico.
- **Inicialização seletiva**: não se escolhe; fica marcada sozinha quando as chaves da aba Inicializar não batem com nenhum dos dois modos, e mostra quais estão desligadas.

**Inicializar** lista as chaves uma a uma:

- **Envio de imagens**: tokens, cenários e documentos novos são recusados com um aviso.
- **Novos cadastros**: o cadastro por e-mail e o primeiro login com outro serviço são recusados. Quem já tem conta entra normalmente.
- **Criação de salas**: ninguém cria sala nova; as salas existentes continuam funcionando.
- **Salas ao vivo**: conexões novas às salas são recusadas e as abertas seguem até reconectar. É uma medida de emergência, porque as partidas param.
- **Medição de uso**: nenhum evento de medição é gravado.

A coluna **Origem** diz de onde vem o estado: Redis (esta janela) ou uma variável do servidor (FLAG_...). Uma chave desligada pela variável aparece cinza: ela vale mais que a janela e só volta a ligar mudando a variável e publicando de novo. A coluna **Desde** mostra quem mudou a chave pela última vez, e quando. **Ligar todas** e **Desligar todas** marcam ou desmarcam todas de uma vez.

Ao desligar algo, a janela pede confirmação. Depois de gravar, as alterações valem em até 30 segundos em todos os servidores, e cada mudança fica no **Log de auditoria**. Se o Redis não responder, nada pode ser gravado: os servidores tratam todas as chaves como ligadas, e o único jeito de desligar é pela variável do servidor.

**Serviços** testa, ao abrir a aba ou em **Testar de novo**, o banco de dados, o Redis, o armazenamento de imagens e o e-mail: estado (em execução, com problema ou desativado), latência, fornecedor e detalhe do erro. Serve para saber se um problema é do sistema ou de um fornecedor antes de mexer numa chave. O teste do e-mail só confere as credenciais, sem enviar nada.

## Log de auditoria

Registro somente leitura de tudo o que os administradores fizeram: quem, o quê, em quem, quando e os detalhes (motivo, prazo, destinatários...). Filtre por tipo de ação ou procure pelo alvo ou pelo administrador.
