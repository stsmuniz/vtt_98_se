# FT8 — Resiliência e prova de carga

**Quando:** semanas 7 e 8 (18/01 a 31/01/2027) · **Esforço:** ≈ 5 h · **Portão:** B

**Objetivo:**
- a sala aguenta quedas de conexão sem confundir ninguém;
- os números de consumo de uma sessão real projetada para a meta cabem nos planos gratuitos, ou já existe uma mitigação decidida.

**Pré-requisitos:** FT7, que inclui a T4.8.

**Ordem:** T5.5 → T5.6 → T7.2 → T7.3 → checklist do Portão B.

---

## T5.5 Resiliência do tempo real (P0, 2 h)

**Como funciona hoje** (`app/pages/rooms/[code].vue`, `connectRoomEvents`):
- o `EventSource` reconecta sozinho quando a função da Vercel atinge a duração máxima;
- quando o navegador encerra a stream de vez (`CLOSED`), o mestre reconecta e o jogador refaz o `/join`;
- ao conectar, o servidor envia o rascunho ao vivo e o histórico de dados.

**Lacunas:**
1. **Indicador de conexão** na barra de status da sala: "Conectado", "Reconectando…" e "Sem conexão", conforme o `readyState`.
2. **Ressincronizar ao reconectar.** Se uma mensagem `connected` chegar depois de uma conexão anterior, buscar de novo o estado salvo da sala: uma `room:update` enviada durante a queda (o mestre salvou ou trocou de cena) se perde. Gravar `sse_reconnected` com `gap_seconds` e `attempts`.
3. **Aba escondida.** Com `document.hidden` por mais de 10 minutos, fechar o `EventSource`; ao voltar a ficar visível, reconectar e ressincronizar. Isso economiza comandos Redis e tempo de função com abas esquecidas, e corrige o caso do celular em segundo plano.
   - Para o **mestre**, avisar antes de fechar, porque os jogadores deixam de vê-lo na presença e a sessão para de contar minutos (T1.5).
   - Alternativa: aplicar o fechamento só a jogadores.
4. Documentar no README a duração máxima medida na T4.0, ou seja, a cadência de reconexão.

**Pronto quando:**
- desligar o Wi-Fi por 30 s mostra "Reconectando…" e, ao voltar, o jogador vê o estado salvo atual;
- uma aba escondida por 10 min fecha a stream (visível no DevTools) e volta sozinha ao ficar visível.

## T5.6 Teste de carga e consumo (P0, 1,5 h)

- **Roteiro:** um script com puppeteer-core (ferramentas em `C:\Users\stsmu\Documents\_fonttmp\tools`, fora do repositório) abre uma sala **real de produção** com 1 mestre e 5 jogadores em contextos de navegador separados, durante **60 minutos**.
  - O mestre move um token a cada 30 s.
  - Os jogadores rolam um dado a cada 2 min.
  - Um jogador fica com a aba escondida por 15 min.
- **Medir antes e depois**, como na T4.0:
  - comandos do Upstash;
  - na Vercel: invocações, GB-h e CPU ativa;
  - operações do Blob e tamanho do banco.
- **Projetar** para 60 sessões de 3 h por mês com 5 participantes, e também para a meta estendida (20 mestres ativos ≈ 100 sessões).
- **Critério:** todo recurso projetado abaixo de **70%** do limite.
  - Se não estiver, a mitigação vai para o Plano de Ação antes do Portão B: pay-as-you-go no Upstash, mudança de arquitetura do tempo real, ou ajuste da meta.
- Registrar tudo na tabela "Medições" do README.

**Pronto quando:** a tabela estiver preenchida e a decisão, registrada.

## T7.2 Exclusão de conta: cobertura das tabelas novas (P0, 0,5 h)

O fluxo já existe (`server/utils/auth.ts` + `accountCleanup.ts`). Falta conferir o que foi criado nas FT2 a FT7:

| Tabela | Na exclusão | Ação |
| --- | --- | --- |
| `analytics_events` | `user_id` vira NULL | No `beforeDelete`, também anular `anon_id` das linhas do usuário, para que o evento não possa mais ser ligado ao navegador |
| `user_acquisition` | CASCADE | — |
| `room_sessions` | `owner_id` vira NULL | — |
| `user_onboarding` | CASCADE | — |
| `app_errors` | Sem dado de usuário | — |
| Linhas do kit (`/kit/`) | Apagadas por CASCADE com o resto | Os arquivos ficam (não são do Blob) |

**Pronto quando:** uma conta de teste com Sala de Exemplo, eventos e sessões for excluída e não sobrar nenhuma linha ligada a ela, nem `anon_id`, e o kit continuar funcionando para as outras contas.

## T7.3 Revisão de uploads depois da FT3 e da FT7 (P0, 0,5 h)

Conferir:
- a identificação do formato pelo conteúdo continua acontecendo **antes** da conversão para WebP;
- `limitInputPixels` continua valendo na conversão;
- o GIF animado é tratado conforme a decisão da T4.2;
- a cota (T4.1) e a taxa (T4.3) não podem ser contornadas pelo `PUT`;
- `upload_rejected` cobre todos os motivos.

**Pronto quando:** cada item estiver testado à mão, com o resultado anotado.

---

## Checklist do Portão B (0,5 h)

- [ ] FT5 a FT8 concluídas no README.
- [ ] T5.6 com todos os recursos projetados abaixo de 70%, ou mitigação decidida e registrada no Plano de Ação.
- [ ] Política v1.4 (ou posterior) publicada; termos atualizados com a decisão de idade mínima, se ela já tiver sido tomada.
- [ ] Backup da semana restaurado com sucesso no último mês.
- [ ] Nenhum erro novo e repetido (mais de 10 ocorrências) sem análise no applet Erros.
- [ ] As chaves gerais foram testadas desde o último deploy.
- [ ] Cards de convite conferidos (T3.5).
- [ ] Jogador no celular conferido de novo depois das mudanças da FT7 e da FT8.
