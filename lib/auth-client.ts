import { createAuthClient } from "better-auth/vue";
import { adminClient } from "better-auth/client/plugins";

// Sem baseURL fixo: o client resolve automaticamente pela origem da página
// (window.location.origin) no navegador, e por BETTER_AUTH_URL no servidor (SSR).
// Assim funciona em dev (http://localhost:3000) e em produção (Vercel) sem precisar
// trocar esse valor manualmente a cada ambiente/deploy.
// adminClient: só para o `session.user` trazer `role`/`banned` tipados (as ações de
// administração usam /api/v1/admin/**, não as rotas do plugin).
export const authClient = createAuthClient({
    plugins: [adminClient()],
});
