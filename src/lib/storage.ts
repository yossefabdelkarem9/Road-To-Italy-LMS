import { randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { invalid } from './errors'

const root = () => path.resolve(/* turbopackIgnore: true */ process.env.STORAGE_DIR ?? '.data')

export const TYPES: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', zip: 'application/zip',
}

/** نوع الملف من محتواه، مش من اسمه */
export function sniff(b: Uint8Array): 'pdf' | 'png' | 'jpg' | 'webp' | 'zip' | null {
  const at = (i: number, s: string) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0))
  if (at(0, '%PDF')) return 'pdf'
  if (b[0] === 0x89 && at(1, 'PNG')) return 'png'
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'webp'
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 3) return 'zip'
  return null
}
export const isImage = (t: string | null) => t === 'png' || t === 'jpg' || t === 'webp'

export async function save(folder: 'study' | 'images' | 'imports', data: Uint8Array, ext: string) {
  const key = `${folder}/${randomUUID()}.${ext}`
  await mkdir(path.join(/* turbopackIgnore: true */ root(), folder), { recursive: true })
  await writeFile(path.join(/* turbopackIgnore: true */ root(), key), data)
  return key
}

const KEY = /^(study|images|imports)\/[0-9a-f-]{36}\.(pdf|png|jpg|webp|xlsx|zip)$/

export async function load(key: string) {
  if (!KEY.test(key)) return null
  return readFile(path.join(/* turbopackIgnore: true */ root(), key)).catch(() => null)
}

/** ملف من فورم. بيرجع null لو الخانة فاضية */
export async function fromForm(form: FormData, name: string, maxMb: number) {
  const f = form.get(name)
  if (!(f instanceof File) || f.size === 0) return null
  if (f.size > maxMb * 1024 * 1024) throw invalid(`The file is larger than ${maxMb}MB.`)
  return { name: f.name, data: new Uint8Array(await f.arrayBuffer()) }
}

export async function saveImage(form: FormData, name: string) {
  const f = await fromForm(form, name, 5)
  if (!f) return null
  const type = sniff(f.data)
  if (!type || !isImage(type)) throw invalid('The image must be a PNG, JPG or WebP.')
  return save('images', f.data, type)
}
