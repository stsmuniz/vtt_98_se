// Conferência do Kit Inicial (FT4/T2.1).
// Uso (na raiz do repo): node scripts/check-kit.mjs
//
// Lê o manifesto `lib/starterKit.ts` (o Node 24 remove os tipos sozinho) e confere:
// - a consistência do manifesto (`validateStarterKit`: ids, prefixo /kit/, autor, licença com origem...);
// - se cada arquivo existe em public/, é WebP e tem a largura e a altura declaradas;
// - os limites de tamanho: mapa <= 4096 px, token entre 256 e 500 px, miniatura de documento
//   <= 500 px e imagem completa <= 2048 px (sempre o lado maior);
// - arquivos em public/kit que nenhum item do manifesto usa (só aviso);
// - o conteúdo mínimo da T2.1: 3 mapas, 10 tokens, 4 documentos (aviso; com --strict, erro).
// Sai com código 1 se houver algum erro.
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { STARTER_KIT, KIT_URL_PREFIX, validateStarterKit } from '../lib/starterKit.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const PUBLIC = join(ROOT, 'public')
const STRICT = process.argv.includes('--strict')

const MINIMUM = { scenario: 3, token: 10, document: 4 }
const LIMITS = {
    scenario: { min: 1, max: 4096 },
    token: { min: 256, max: 500 },
    thumb: { min: 1, max: 500 },
    full: { min: 1, max: 2048 },
}

const errors = [...validateStarterKit()]
const warnings = []
const used = new Set()

async function checkFile(item, url, width, height, limit) {
    const at = `[${item.id}] ${url}`
    if (typeof url !== 'string' || !url.startsWith(KIT_URL_PREFIX)) return
    used.add(url)
    const path = join(PUBLIC, ...url.split('/').filter(Boolean))
    if (!existsSync(path)) {
        errors.push(`${at}: arquivo não existe`)
        return
    }
    let meta
    try {
        meta = await sharp(path).metadata()
    } catch (err) {
        errors.push(`${at}: não foi possível ler a imagem (${err.message})`)
        return
    }
    if (meta.format !== 'webp') errors.push(`${at}: formato ${meta.format}, esperado webp`)
    // Em WebP animado, `height` é a altura de todos os quadros somados; `pageHeight` é a de um quadro.
    const realHeight = meta.pageHeight ?? meta.height
    if (meta.width !== width || realHeight !== height)
        errors.push(`${at}: tem ${meta.width}x${realHeight}, o manifesto diz ${width}x${height}`)
    const longest = Math.max(meta.width, realHeight)
    if (longest > limit.max || longest < limit.min)
        errors.push(`${at}: lado maior ${longest} px fora do limite (${limit.min} a ${limit.max} px)`)
}

for (const item of STARTER_KIT) {
    if (item.kind === 'scenario') await checkFile(item, item.file, item.width, item.height, LIMITS.scenario)
    else if (item.kind === 'token') await checkFile(item, item.file, item.width, item.height, LIMITS.token)
    else {
        await checkFile(item, item.file, item.width, item.height, LIMITS.thumb)
        await checkFile(item, item.fullFile, item.fullWidth, item.fullHeight, LIMITS.full)
    }
}

function listFiles(dir) {
    if (!existsSync(dir)) return []
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name)
        return statSync(path).isDirectory() ? listFiles(path) : [path]
    })
}

for (const path of listFiles(join(PUBLIC, 'kit'))) {
    const url = '/' + relative(PUBLIC, path).split(sep).join('/')
    if (!used.has(url)) warnings.push(`${url}: arquivo fora do manifesto`)
}

const counts = { scenario: 0, token: 0, document: 0 }
for (const item of STARTER_KIT) counts[item.kind]++
for (const [kind, min] of Object.entries(MINIMUM)) {
    if (counts[kind] < min) (STRICT ? errors : warnings).push(`conteúdo mínimo: ${counts[kind]} de ${min} (${kind})`)
}

console.log(`Kit Inicial: ${counts.scenario} mapas, ${counts.token} tokens, ${counts.document} documentos`)
for (const w of warnings) console.warn(`aviso: ${w}`)
for (const e of errors) console.error(`erro: ${e}`)
if (errors.length) {
    console.error(`${errors.length} erro(s).`)
    process.exit(1)
}
console.log('OK')
