/**
 * Applets da pasta "Administração" (só para administradores). Mesmo formato do Painel de
 * Controle (`controlPanel.ts`): cada linha abre um app do registro (`apps.ts`).
 */
import type { ControlPanelApplet } from '~/desktop/controlPanel'

export const ADMIN_APPLETS: ControlPanelApplet[] = [
  { appId: 'admin-users', name: 'Usuários', icon: 'users', description: 'Contas: papel, suspensão, sessões, confirmação de e-mail e exclusão.' },
  { appId: 'admin-content', name: 'Moderação', icon: 'image', description: 'Tokens, documentos, cenários, cenas e salas de todos os usuários.' },
  { appId: 'admin-reports', name: 'Denúncias', icon: 'warning', description: 'Denúncias de salas e imagens enviadas por usuários e visitantes.' },
  { appId: 'admin-mail', name: 'E-mail', icon: 'mail', description: 'Envia um e-mail com o modelo do VTT 98 SE para usuários escolhidos.' },
  { appId: 'admin-announcements', name: 'Avisos', icon: 'info', description: 'Avisos do sistema mostrados a todos ao entrar.' },
  { appId: 'admin-stats', name: 'Estatísticas', icon: 'monitor', description: 'Usuários, cadastros, conteúdo e salas em números.' },
  { appId: 'admin-funnel', name: 'Funil', icon: 'search', description: 'Medição de uso por semana: cadastros, salas, convites, sessões e origem.' },
  { appId: 'admin-system-config', name: 'Configuração do Sistema', icon: 'computer', description: 'Modo de inicialização, chaves do sistema (envios, cadastros, salas, medição) e estado dos serviços.' },
  { appId: 'admin-audit', name: 'Log de auditoria', icon: 'log', description: 'Tudo o que os administradores fizeram, com data e autor.' },
]
