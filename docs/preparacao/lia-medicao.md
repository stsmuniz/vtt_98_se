# Teste de balanceamento do legítimo interesse: medição de uso (FT2)

Registro do teste de legítimo interesse (LGPD, art. 7º, IX, e art. 10) que sustenta a medição de uso descrita na Política de Privacidade v1.4 (seções 3.2, 4 e 13). Feito em 08/12/2026, junto com a T7.1. **Não é um parecer jurídico.** Antes do lançamento, convém que alguém da área jurídica revise este texto junto com o [Guia Orientativo de Cookies da ANPD](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/processo-guia-orientativo-cookies-e-protecao-de-dados-pessoais.pdf). Os escritórios leem de formas diferentes o trecho do guia sobre cookies analíticos.

## 1. Finalidade (o interesse é legítimo?)

Saber se o VTT 98 SE cumpre o que promete: saber se as pessoas que se cadastram chegam a jogar, se convidam jogadores e voltam, e de onde vêm. Isso orienta melhorias no produto e onde investir o pouco tempo de divulgação. É uma finalidade concreta, ligada ao próprio serviço, e não envolve publicidade, venda de dados nem perfis individuais.

## 2. Necessidade (dá para fazer com menos?)

O que a medição coleta e o que fica de fora:

| Coletado | Por que é preciso | O que fica de fora |
| --- | --- | --- |
| Eventos com data, tipo e props categóricas (`lib/analyticsEvents.ts`, lista fechada) | Contar as etapas do funil | Conteúdo, nomes, textos, resultados de dados, IP. O servidor descarta qualquer prop fora da lista |
| `user_id` nos eventos de quem está conectado | Contar contas diferentes e não ações repetidas, e calcular "mestre ativo" | Nenhum dado de cadastro é copiado para o evento |
| `vtt98_anon`, um UUID aleatório no localStorage | Contar visitantes sem conta | Não deriva de nada do usuário e é apagado quando a pessoa recusa |
| `vtt98_ft`, cookie de 30 dias com UTM, `ref`, host do referrer, página de chegada e data | Atribuir a origem do cadastro | Só é gravado quando há campanha ou site externo. O cookie não leva o referrer completo |
| Sessões de jogo com contagem de participantes e minutos | Medir partidas reais | Os nomes dos participantes ficam de fora |

Alternativas consideradas:
- Usar só estatísticas agregadas sem identificador, como o Vercel Web Analytics. Elas não respondem "quem se cadastrou chegou a jogar?".
- Usar consentimento prévio. Perderia a atribuição de quem ignora o aviso e, com isso, a pergunta principal do funil.

## 3. Balanceamento (expectativas e impacto no titular)

- **Expectativa:** quem usa um serviço gratuito espera que o mantenedor saiba quantas pessoas usam cada recurso. A medição é própria, primária e não sai do serviço: fica no mesmo banco, com os mesmos operadores.
- **Impacto:** baixo. Não há decisão automatizada, perfil, publicidade ou compartilhamento. Os números são vistos só de forma agregada, no applet Funil, e apenas por administradores.
- **Público jovem (art. 14 e ECA Digital):** os dados coletados são os mesmos para todos e não têm finalidade comercial. Não há perfilamento.
- **Retenção:** 180 dias para eventos e sessões, e 30 dias para o cookie de origem. Ao excluir a conta, os eventos são desvinculados (`set null`) e a origem do cadastro é apagada (`cascade`).

## 4. Salvaguardas

- **Transparência:** a Política v1.4 tem a tabela de cookies e de armazenamento. O aviso aparece na primeira visita em todas as páginas (`app/components/MeasurementNotice.vue`).
- **Oposição simples:**
  - "Não permitir medição" no aviso e na Política (seção 13, `#medicao`) apaga `vtt98_anon` e `vtt98_ft` e interrompe o envio (`app/utils/measurement.ts`).
  - O Global Privacy Control vale como recusa.
  - Para os eventos que o servidor grava ligados à conta, a oposição é feita por e-mail.
- **Minimização no código:** a lista de props é fechada, o tamanho de cada valor e de cada lote é limitado, há rate limit em `/api/e` e RLS em todas as tabelas.

## 5. Conclusão e revisão

O legítimo interesse é adequado, porque o impacto é baixo, há salvaguardas e a oposição é simples. Esta avaliação deve ser refeita se alguma das condições abaixo acontecer:
- um evento novo carregar algo além de categorias e números;
- a medição passar a usar um fornecedor terceiro;
- surgir público relevante na UE, onde o ePrivacy exige consentimento para armazenamento não essencial;
- a ANPD publicar orientação diferente.
