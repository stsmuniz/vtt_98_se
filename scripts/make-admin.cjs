// Dá (ou tira) o papel de administrador de uma conta. É o único jeito de criar o primeiro admin;
// os seguintes podem ser promovidos pelo app Administração > Usuários.
//
//   node --env-file=.env scripts/make-admin.cjs <email>            # promove
//   node --env-file=.env scripts/make-admin.cjs <email> --revoke   # volta a usuário comum
//
// Usa DATABASE_URL se estiver definido (Postgres local), senão o pooler do Supabase (modo sessão),
// igual a scripts/list-tables.cjs. Para rodar contra o Supabase com DATABASE_URL no .env:
//   DATABASE_URL= node --env-file=.env scripts/make-admin.cjs <email>
const postgres = require('postgres')
const { supabaseSsl } = require('../server/db/ssl.cjs')

const [email, flag] = process.argv.slice(2)
if (!email) {
  console.error('Uso: node --env-file=.env scripts/make-admin.cjs <email> [--revoke]')
  process.exit(1)
}
const role = flag === '--revoke' ? 'user' : 'admin'

const sql = process.env.DATABASE_URL
  ? postgres(process.env.DATABASE_URL)
  : postgres({
      host: process.env.SUPABASE_POOLER_HOST,
      port: 5432,
      database: 'postgres',
      username: `postgres.${new URL(process.env.SUPABASE_URL).hostname.split('.')[0]}`,
      password: process.env.SUPABASE_PASSWORD,
      ssl: supabaseSsl(),
    })

sql`UPDATE "user" SET role = ${role}, updated_at = now() WHERE lower(email) = lower(${email}) RETURNING id, name, email, role`
  .then((rows) => {
    if (!rows.length) {
      console.error(`Nenhuma conta com o e-mail ${email}.`)
      process.exitCode = 1
    } else {
      console.log(`${rows[0].name} <${rows[0].email}> agora tem o papel "${rows[0].role}".`)
    }
    return sql.end()
  })
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
    return sql.end()
  })
