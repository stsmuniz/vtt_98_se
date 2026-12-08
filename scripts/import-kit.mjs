// Copia os itens do Kit Inicial (lib/starterKit.ts) para a biblioteca de uma conta (FT4/T2.2, passo 1).
// É o ponto de partida para montar a Sala de Exemplo no editor; depois, scripts/export-sample-room.mjs.
//
//   node --env-file=.env scripts/import-kit.mjs <email>
//
// Cria linhas em `scenarios`, `tokens` e `documents` com as URLs /kit/... e a tag 'kit'. Um item
// que a conta já tem (mesma URL de imagem) é pulado, então rodar de novo depois de acrescentar
// itens ao manifesto só copia os novos. Não usa o Blob.
import { STARTER_KIT, validateStarterKit } from '../lib/starterKit.ts'
import { connect } from './_db.mjs'

const email = process.argv[2]
if (!email) {
    console.error('Uso: node --env-file=.env scripts/import-kit.mjs <email>')
    process.exit(1)
}
const problems = validateStarterKit()
if (problems.length) {
    console.error('O manifesto tem erros (rode scripts/check-kit.mjs):\n' + problems.join('\n'))
    process.exit(1)
}
if (!STARTER_KIT.length) {
    console.error('O manifesto lib/starterKit.ts está vazio.')
    process.exit(1)
}

const TABLE = { scenario: 'scenarios', token: 'tokens', document: 'documents' }
const { sql, target } = connect()
try {
    const [owner] = await sql`select id, name from "user" where lower(email) = lower(${email})`
    if (!owner) throw new Error(`Nenhuma conta com o e-mail ${email} (${target}).`)

    const created = { scenario: 0, token: 0, document: 0 }
    let skipped = 0
    await sql.begin(async (tx) => {
        for (const item of STARTER_KIT) {
            const table = TABLE[item.kind]
            const [existing] = await tx`select id from ${tx(table)} where user_id = ${owner.id} and image = ${item.file} limit 1`
            if (existing) {
                skipped++
                continue
            }
            const row = {
                name: item.name,
                image: item.file,
                width: item.width,
                height: item.height,
                tags: tx.json(item.tags),
                user_id: owner.id,
            }
            if (item.kind === 'token') row.attributes = tx.json(item.attributes ?? [])
            if (item.kind === 'document') Object.assign(row, { full_image: item.fullFile, full_width: item.fullWidth, full_height: item.fullHeight })
            await tx`insert into ${tx(table)} ${tx(row)}`
            created[item.kind]++
        }
    })
    console.log(`${owner.name} <${email}> (${target}): ${created.scenario} cenários, ${created.token} tokens e ${created.document} documentos copiados; ${skipped} já existiam.`)
} catch (error) {
    console.error(error.message ?? error)
    process.exitCode = 1
} finally {
    await sql.end()
}
