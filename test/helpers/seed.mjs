// Dados locais para os testes em tela (mobile/T-001): conta, cena e sala. Recusa banco que não seja local.
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

export const TEST_EMAIL = 'suite-mobile@example.test'
export const TEST_PASSWORD = 'Suite-Mobile-1234'

try { process.loadEnvFile('.env') } catch { /* sem .env: usa o ambiente */ }

function localDbUrl() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL ausente: os testes em tela usam o Postgres local (docker compose up -d).')
  const host = new URL(url).hostname
  if (!['localhost', '127.0.0.1'].includes(host)) throw new Error(`Recusado: DATABASE_URL aponta para ${host}, não para o banco local.`)
  return url
}

/** Cria (ou reaproveita) a conta de teste, uma cena com tokens e uma sala sem senha. */
export async function seedRoom() {
  const url = localDbUrl()
  const postgres = (await import('postgres')).default
  const { hashPassword } = await import(pathToFileURL(resolve('node_modules/better-auth/dist/crypto/index.mjs')).href)
  const sql = postgres(url, { max: 1 })
  try {
    let [user] = await sql`select id from "user" where email = ${TEST_EMAIL}`
    if (!user) {
      const id = crypto.randomUUID().replaceAll('-', '')
      const hash = await hashPassword(TEST_PASSWORD)
      await sql`insert into "user" (id, name, email, email_verified, created_at, updated_at) values (${id}, 'Suite Mobile', ${TEST_EMAIL}, true, now(), now())`
      await sql`insert into account (id, account_id, provider_id, user_id, password, created_at, updated_at) values (${crypto.randomUUID().replaceAll('-', '')}, ${id}, 'credential', ${id}, ${hash}, now(), now())`
      user = { id }
    }
    await sql`delete from rooms where user_id = ${user.id}`
    await sql`delete from scenes where user_id = ${user.id}`
    await sql`delete from scenarios where user_id = ${user.id}`
    // SEED_SCENARIO='{"image":"url","width":1104,"height":621}' troca o cenário (screenshots).
    const scen = JSON.parse(process.env.SEED_SCENARIO || 'null')
    const W = scen?.width || 1280, H = scen?.height || 720
    const [sc] = await sql`insert into scenarios (name, image, width, height, tags, user_id) values ('Nuvens (suite)', ${scen?.image || '/assets/backgrounds/clouds_background.jpg'}, ${W}, ${H}, '[]'::jsonb, ${user.id}) returning id`
    const attrs = [{ name: 'PV', value: '10', currentValue: '7', maxValue: '10', showBar: true }]
    // SEED_TOKEN_IMAGES='{"Alice":"url",...}' troca as imagens (usado para tirar screenshots).
    const imgs = JSON.parse(process.env.SEED_TOKEN_IMAGES || '{}')
    const mk = (id, name, x, y) => ({ id, name, image: imgs[name] || '/assets/logos/vtt_98_se_logo_v1.png', x, y, scaleX: 1, scaleY: 1, width: 128, height: 128, opacity: 100, rotation: 0, attributes: attrs, showName: true })
    const doc = { id: 1004, kind: 'document', documentId: 1, name: 'Flyer', image: imgs.Documento || '/assets/logos/vtt_98_se_logo_v1_vertical.png', fullImage: imgs.Documento || '/assets/logos/vtt_98_se_logo_v1_vertical.png', x: 600, y: 100, scaleX: 1, scaleY: 1, width: 114, height: 150, opacity: 100, rotation: 0, attributes: [] }
    // SEED_TOKEN_IMAGES.Arara: acrescenta um NPC (sem atributos) no lugar do documento.
    const npc = imgs.Arara ? [{ ...mk(1005, 'Arara', 760, 110), attributes: [] }] : [doc]
    const tokens = [mk(1001, 'Alice', 200, 200), mk(1002, 'Athos', 520, 300), mk(1003, 'Darlla', 880, 420), ...npc]
    const [scene] = await sql`insert into scenes (name, scenario_id, user_id, width, height, tags, tokens, drawings) values ('Cena (suite)', ${sc.id}, ${user.id}, ${W}, ${H}, '[]'::jsonb, ${sql.json(tokens)}, '[]'::jsonb) returning id`
    const code = 'Suite' + Math.random().toString(36).slice(2, 7)
    const snapshot = { sceneId: scene.id, width: W, height: H, tokens, startingPosition: null, drawings: [] }
    await sql`insert into rooms (code, name, password, tags, user_id, scene_id, snapshot) values (${code}, 'Sala (suite mobile)', null, '[]'::jsonb, ${user.id}, ${scene.id}, ${sql.json(snapshot)})`
    return { code, email: TEST_EMAIL, password: TEST_PASSWORD, userId: user.id, sceneId: scene.id }
  } finally {
    await sql.end()
  }
}
