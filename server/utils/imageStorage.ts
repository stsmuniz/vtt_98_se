import { createError } from 'h3'
import { put } from '@vercel/blob'
import sharp from 'sharp'

/**
 * Como cada tipo de imagem é gravada (FT3/T4.2): sempre em WebP, com a rotação EXIF aplicada, sem
 * metadados (o sharp descarta EXIF/GPS por padrão) e com o lado maior limitado, sem ampliar.
 * - `token`: 500 px. Testa WebP com perdas (qualidade 90) e sem perdas e fica com o menor: arte em
 *   pixels e ícones saem idênticos e pequenos; fotos e pinturas, com perdas. A transparência fica.
 * - `scenario`: 4096 px, WebP com perdas (qualidade 85). Mapas fotográficos ou pintados caem muito
 *   de tamanho; 4096 mantém o mapa nítido no zoom (revisar no celular, T2.6).
 * GIF animado vira WebP animado (todos os quadros são redimensionados juntos).
 */
export type ImageProfile = 'token' | 'scenario'
const PROFILES: Record<ImageProfile, { max: number, quality: number, tryLossless: boolean }> = {
    token: { max: 500, quality: 90, tryLossless: true },
    scenario: { max: 4096, quality: 85, tryLossless: false },
}

/** Lado maior das duas versões de um Documento. */
const DOCUMENT_THUMB_MAX = 500
const DOCUMENT_FULL_MAX = 2048
/** Recusa imagens com mais pixels que isso (proteção contra imagens "bomba" que estouram a memória). */
const MAX_INPUT_PIXELS = 100_000_000
/** Tamanho máximo do arquivo enviado (a Vercel já corta corpos acima de 4,5 MB). */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

/**
 * Formatos aceitos, identificados pelo conteúdo (sharp), nunca pelo nome do arquivo: a extensão e
 * o Content-Type gravados no Blob vêm daqui. SVG fica de fora (pode conter script), assim como
 * qualquer coisa que o navegador pudesse tratar como página (ex.: `x.html` com cabeçalho de PNG).
 */
const ALLOWED_FORMATS: Record<string, { extension: string, contentType: string }> = {
    png: { extension: 'png', contentType: 'image/png' },
    jpeg: { extension: 'jpg', contentType: 'image/jpeg' },
    webp: { extension: 'webp', contentType: 'image/webp' },
    gif: { extension: 'gif', contentType: 'image/gif' },
}

// `data.reason` classifica a recusa para a medição (`upload_rejected`, ver server/utils/api.ts).
const invalidImage = () => createError({
    statusCode: 400,
    statusMessage: 'O arquivo não é uma imagem válida. Use PNG, JPEG, WebP ou GIF.',
    data: { reason: 'formato' },
})

/** Confere tamanho e formato real do arquivo; lança 400 se não for uma imagem aceita. */
async function inspectImage(buffer: Buffer) {
    if (!buffer?.length) throw invalidImage()
    if (buffer.length > MAX_UPLOAD_BYTES) {
        throw createError({ statusCode: 400, statusMessage: 'A imagem é grande demais (máximo de 10 MB).', data: { reason: 'tamanho' } })
    }
    let metadata: sharp.Metadata
    try {
        metadata = await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS }).metadata()
    } catch {
        throw invalidImage()
    }
    const format = ALLOWED_FORMATS[metadata.format ?? '']
    if (!format || !metadata.width || !metadata.height) throw invalidImage()
    if (metadata.width * metadata.height > MAX_INPUT_PIXELS) {
        throw createError({ statusCode: 400, statusMessage: 'A imagem tem resolução grande demais.', data: { reason: 'tamanho' } })
    }
    return { metadata, format }
}

export type StoredImageVariants = {
    thumb: StoredImage
    full: StoredImage
}

export type StoredImage = {
    url: string
    width: number
    height: number
    /** Tamanho do arquivo gravado no Blob, em bytes. */
    bytes: number
}

/**
 * Converte a imagem para WebP segundo o perfil (ver PROFILES) e sobe o resultado pro Vercel Blob.
 * Retorna a URL pública e as dimensões reais do arquivo salvo, para manter width/height do registro
 * consistentes com a imagem que de fato foi armazenada.
 */
export async function storeImage(prefix: string, baseName: string, buffer: Buffer, profile: ImageProfile = 'token'): Promise<StoredImage> {
    const { metadata } = await inspectImage(buffer)
    const { max, quality, tryLossless } = PROFILES[profile]
    const animated = (metadata.pages ?? 1) > 1

    const render = (options: sharp.WebpOptions) => sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS, animated })
        .rotate()
        .resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true })
        .webp(options)
        .toBuffer({ resolveWithObject: true })

    let output: { data: Buffer, info: sharp.OutputInfo }
    try {
        const candidates = await Promise.all([
            render({ quality }),
            ...(tryLossless && !animated ? [render({ lossless: true })] : []),
        ])
        output = candidates.reduce((best, candidate) => (candidate.data.length < best.data.length ? candidate : best))
    } catch {
        throw invalidImage()
    }

    const blob = await put(`${prefix}/${baseName}.webp`, output.data, {
        access: 'public',
        addRandomSuffix: true,
        contentType: 'image/webp',
    })

    // Num WebP animado, `info.height` é a altura de todos os quadros empilhados.
    const height = animated ? (output.info.pageHeight ?? output.info.height) : output.info.height
    return { url: blob.url, width: output.info.width, height, bytes: output.data.length }
}

/**
 * Documentos: a partir do original gera a miniatura (500 px) e a versão grande (2048 px), ambas em
 * WebP, sempre com o lado maior limitado (proporção preservada, sem ampliar imagens menores) e com
 * a rotação EXIF aplicada. O original NÃO é guardado. Lança 400 se o arquivo não for uma imagem.
 */
export async function storeImageVariants(prefix: string, baseName: string, buffer: Buffer): Promise<StoredImageVariants> {
    await inspectImage(buffer)
    const render = (max: number, quality: number) => sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS })
        .rotate()
        .resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true })
        .webp({ quality })
        .toBuffer({ resolveWithObject: true })

    let thumb: Awaited<ReturnType<typeof render>>
    let full: Awaited<ReturnType<typeof render>>
    try {
        [thumb, full] = await Promise.all([render(DOCUMENT_THUMB_MAX, 80), render(DOCUMENT_FULL_MAX, 85)])
    } catch {
        throw createError({ statusCode: 400, statusMessage: 'O arquivo não é uma imagem válida (ou é grande demais).', data: { reason: 'formato' } })
    }

    const upload = async (suffix: string, rendered: typeof thumb): Promise<StoredImage> => {
        const blob = await put(`${prefix}/${baseName}-${suffix}.webp`, rendered.data, {
            access: 'public',
            addRandomSuffix: true,
            contentType: 'image/webp',
        })
        return { url: blob.url, width: rendered.info.width, height: rendered.info.height, bytes: rendered.data.length }
    }

    const [thumbStored, fullStored] = await Promise.all([upload('thumb', thumb), upload('full', full)])
    return { thumb: thumbStored, full: fullStored }
}
