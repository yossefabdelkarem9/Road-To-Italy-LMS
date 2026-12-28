import { crc32, deflateSync } from 'node:zlib'

/** صورة PNG صغيرة سليمة */
export function png() {
  const chunk = (type: string, data: Buffer) => { const body = Buffer.concat([Buffer.from(type), data]); const n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(data.length); c.writeUInt32BE(crc32(body)); return Buffer.concat([n, body, c]) }
  const head = Buffer.alloc(13); head.writeUInt32BE(60, 0); head.writeUInt32BE(40, 4); head.set([8, 2], 8)
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(180, 90)])
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.concat(Array(40).fill(row)))), chunk('IEND', Buffer.alloc(0))])
}
