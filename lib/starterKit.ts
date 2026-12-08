/**
 * Kit Inicial (FT4/T2.1): imagens estáticas em `public/kit/`, servidas pela CDN a partir do deploy.
 * Não usam o Blob nem entram na cota de ninguém. A Sala de Exemplo (T2.2) copia estes itens para a
 * biblioteca do usuário como linhas de `tokens`, `scenarios` e `documents` com URLs `/kit/...`.
 *
 * Regras de licença (docs/preparacao/FT4-sala-de-exemplo.md):
 * - só entra o que tiver licença registrada aqui;
 * - prefira arte própria ou CC0; CC BY exige crédito (a seção "Kit Inicial" do `about` sai deste arquivo);
 * - nada de licença "não comercial", "compartilha igual" (CC BY-SA) ou GPL;
 * - nada de arte oficial de Ordem Paranormal, Tormenta20, D&D ou outras marcas;
 * - o repositório é público: a licença precisa permitir redistribuir o arquivo.
 *
 * Arquivos (todos .webp, já otimizados; `scripts/check-kit.mjs` confere existência e dimensões):
 * - mapas:      public/kit/mapas/<nome>.webp            lado maior <= 4096 px
 * - tokens:     public/kit/tokens/<nome>.webp           256 a 500 px
 * - documentos: public/kit/documentos/<id>-thumb.webp   500 px
 *               public/kit/documentos/<id>-full.webp    lado maior <= 2048 px
 *
 * Os `id`s são estáveis: `server/assets/sample-room.json` referencia os itens por eles. Não renomeie
 * um id que já esteja na sala de exemplo; crie outro e regenere a sala.
 */

/** Licenças aceitas no kit. CC BY 3.0 entra por causa do game-icons.net. */
export type KitLicense = 'CC0-1.0' | 'CC-BY-3.0' | 'CC-BY-4.0' | 'proprio'

export const KIT_LICENSES: Record<KitLicense, { label: string, url?: string, requiresCredit: boolean }> = {
    'CC0-1.0': {
        label: 'CC0 1.0 (domínio público)',
        url: 'https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br',
        requiresCredit: false,
    },
    'CC-BY-3.0': {
        label: 'CC BY 3.0',
        url: 'https://creativecommons.org/licenses/by/3.0/deed.pt-br',
        requiresCredit: true,
    },
    'CC-BY-4.0': {
        label: 'CC BY 4.0',
        url: 'https://creativecommons.org/licenses/by/4.0/deed.pt-br',
        requiresCredit: true,
    },
    'proprio': {
        label: 'arte própria do VTT 98 SE',
        requiresCredit: false,
    },
}

/**
 * Material de terceiros usado para compor um item (tiles de um mapa, foto de um documento, textura
 * de papel...). Mesmo CC0 é registrado: dá o crédito por cortesia e guarda a origem do arquivo.
 */
export interface KitSource {
    /** O que foi usado, ex.: 'Tiles "Roguelike Modern City"', 'Fotografia de 1912'. */
    title: string
    author: string
    license: KitLicense
    /** Página de onde o material foi baixado (não o link direto do arquivo). */
    sourceUrl: string
    /** Data do download (AAAA-MM-DD), para provar a licença vigente se a página mudar. */
    retrievedAt: string
}

export type KitItemKind = 'scenario' | 'token' | 'document'

export interface KitItem {
    /** Estável: 'token-investigadora-1', 'mapa-corredor', 'doc-carta'. */
    id: string
    kind: KitItemKind
    /** Nome que aparece na biblioteca do usuário (sem "(Cópia)"). */
    name: string
    /** URL pública, ex.: '/kit/tokens/investigadora-1.webp'. */
    file: string
    width: number
    height: number
    /** Só documentos: imagem completa (o `file` é a miniatura). */
    fullFile?: string
    fullWidth?: number
    fullHeight?: number
    /** Sempre inclui 'kit' (KIT_TAG); `kitItems` acrescenta se faltar. */
    tags: string[]
    /** Só tokens. */
    attributes?: { name: string, value: string }[]
    /** Licença do arquivo final. Um mapa montado com tiles CC0 é 'proprio' + `sources`. */
    license: KitLicense
    author: string
    /** Origem do arquivo final, quando ele veio pronto de fora. */
    sourceUrl?: string
    /** Material de terceiros usado na composição. Obrigatório quando houver CC BY. */
    sources?: KitSource[]
}

export const KIT_TAG = 'kit'

/** Prefixo das URLs do kit (aceito por `isAllowedImageUrl`, ignorado pela limpeza do Blob). */
export const KIT_URL_PREFIX = '/kit/'

/** Autor dos itens de arte própria. */
export const KIT_PROJECT_AUTHOR = 'VTT 98 SE'

/*
 * Conteúdo mínimo (T2.1): 3 mapas, 10 a 12 tokens, 3 documentos + "Bem-vindo, mestre".
 * Inclua cada item aqui só quando o arquivo existir em public/kit e a licença estiver registrada.
 *
 * Planejado:
 *   mapas      mapa-corredor (Corredor do prédio abandonado), mapa-investigacao (Sala de investigação),
 *              mapa-rua-noite (Rua à noite)
 *   tokens     4-5 investigadores (token-investigador-1..), 6-7 silhuetas de criaturas (token-criatura-1..)
 *   documentos doc-carta, doc-foto-antiga, doc-relatorio, doc-bem-vindo
 *
 * Exemplos de entrada (descomente e ajuste):
 *
 *   {
 *       id: 'mapa-corredor',
 *       kind: 'scenario',
 *       name: 'Corredor do prédio abandonado',
 *       file: '/kit/mapas/corredor.webp',
 *       width: 4096, height: 2048,
 *       tags: ['kit', 'mapa', 'interior'],
 *       license: 'proprio',
 *       author: KIT_PROJECT_AUTHOR,
 *       sources: [{
 *           title: 'Tiles "Roguelike Modern City"',
 *           author: 'Kenney',
 *           license: 'CC0-1.0',
 *           sourceUrl: 'https://kenney.nl/assets/...',
 *           retrievedAt: '2026-12-08',
 *       }],
 *   },
 *   {
 *       id: 'token-criatura-1',
 *       kind: 'token',
 *       name: 'Criatura (silhueta)',
 *       file: '/kit/tokens/criatura-1.webp',
 *       width: 256, height: 256,
 *       tags: ['kit', 'criatura'],
 *       attributes: [{ name: 'Vida', value: '20' }],
 *       license: 'CC-BY-3.0',
 *       author: '<autor do ícone>',
 *       sourceUrl: 'https://game-icons.net/...',
 *   },
 *   {
 *       id: 'doc-foto-antiga',
 *       kind: 'document',
 *       name: 'Foto antiga',
 *       file: '/kit/documentos/doc-foto-antiga-thumb.webp',
 *       width: 500, height: 375,
 *       fullFile: '/kit/documentos/doc-foto-antiga-full.webp',
 *       fullWidth: 2048, fullHeight: 1536,
 *       tags: ['kit', 'documento'],
 *       license: 'proprio',
 *       author: KIT_PROJECT_AUTHOR,
 *       sources: [
 *           { title: '<título da foto>', author: '<acervo>', license: 'CC0-1.0', sourceUrl: '...', retrievedAt: '...' },
 *           { title: 'Textura de papel', author: 'ambientCG', license: 'CC0-1.0', sourceUrl: '...', retrievedAt: '...' },
 *       ],
 *   },
 */
const ITEMS: KitItem[] = []

/** Todos os itens do kit, com a tag 'kit' garantida. */
export const STARTER_KIT: readonly KitItem[] = ITEMS.map(item => ({
    ...item,
    tags: item.tags.includes(KIT_TAG) ? item.tags : [KIT_TAG, ...item.tags],
}))

export function kitItem(id: string): KitItem | undefined {
    return STARTER_KIT.find(item => item.id === id)
}

export function kitItemsOfKind(kind: KitItemKind): KitItem[] {
    return STARTER_KIT.filter(item => item.kind === kind)
}

export function isKitUrl(url: string | null | undefined): boolean {
    return typeof url === 'string' && url.startsWith(KIT_URL_PREFIX)
}

/** Linha da seção de créditos do `about`: um item ou um material usado nele. */
export interface KitCredit {
    itemName: string
    title?: string
    author: string
    license: KitLicense
    licenseLabel: string
    licenseUrl?: string
    sourceUrl?: string
}

/**
 * Créditos para a página `about`. Lista os materiais de terceiros (inclusive CC0, por cortesia) e,
 * para itens sem material de terceiros, o próprio item.
 */
export function kitCredits(): KitCredit[] {
    const credit = (itemName: string, c: { title?: string, author: string, license: KitLicense, sourceUrl?: string }): KitCredit => ({
        itemName,
        title: c.title,
        author: c.author,
        license: c.license,
        licenseLabel: KIT_LICENSES[c.license].label,
        licenseUrl: KIT_LICENSES[c.license].url,
        sourceUrl: c.sourceUrl,
    })
    return STARTER_KIT.flatMap(item => item.sources?.length
        ? item.sources.map(source => credit(item.name, source))
        : [credit(item.name, item)])
}

/**
 * Erros de consistência do manifesto (sem olhar os arquivos; isso é com `scripts/check-kit.mjs`).
 * Lista vazia = ok.
 */
export function validateStarterKit(items: readonly KitItem[] = STARTER_KIT): string[] {
    const errors: string[] = []
    const ids = new Set<string>()
    for (const item of items) {
        const at = `[${item.id}]`
        if (ids.has(item.id)) errors.push(`${at} id repetido`)
        ids.add(item.id)
        if (!isKitUrl(item.file)) errors.push(`${at} file fora de ${KIT_URL_PREFIX}`)
        if (!item.file.endsWith('.webp')) errors.push(`${at} file não é .webp`)
        if (!item.author.trim()) errors.push(`${at} sem autor`)
        if (item.kind === 'document' && (!item.fullFile || !item.fullWidth || !item.fullHeight))
            errors.push(`${at} documento sem fullFile/fullWidth/fullHeight`)
        if (item.kind !== 'document' && item.fullFile) errors.push(`${at} fullFile só vale para documentos`)
        if (item.kind !== 'token' && item.attributes) errors.push(`${at} attributes só vale para tokens`)
        if (item.license !== 'proprio' && !item.sourceUrl && !item.sources?.length)
            errors.push(`${at} licença de terceiros sem sourceUrl`)
        for (const source of item.sources ?? []) {
            if (!source.sourceUrl) errors.push(`${at} material "${source.title}" sem sourceUrl`)
            if (!/^\d{4}-\d{2}-\d{2}$/.test(source.retrievedAt)) errors.push(`${at} material "${source.title}" sem retrievedAt válido`)
        }
    }
    return errors
}
