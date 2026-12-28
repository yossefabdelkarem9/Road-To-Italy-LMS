export type Playback =
  | { provider: 'vdocipher'; otp: string; playbackInfo: string }
  | { provider: 'demo'; watermark: string }

export interface VideoProvider {
  name: 'vdocipher' | 'demo'
  playback(videoId: string, viewer: { id: number; name: string; phone: string }): Promise<Playback>
  status(videoId: string): Promise<'processing' | 'ready' | 'failed'>
}

const API = 'https://dev.vdocipher.com/api/videos'

function vdocipher(secret: string): VideoProvider {
  async function call(path: string, body?: unknown) {
    const res = await fetch(`${API}/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Apisecret ${secret}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`VdoCipher ${path.split('/')[1] ?? 'video'}: HTTP ${res.status}`)
    return res.json()
  }
  return {
    name: 'vdocipher',
    async playback(videoId, viewer) {
      // العلامة المائية بتتحدد هنا على السيرفر، فالطالب مايقدرش يغيرها
      const annotate = JSON.stringify([{
        type: 'rtext', text: `${viewer.name} ${viewer.phone}`,
        alpha: '0.55', color: '0xFFFFFF', size: '15', interval: '7000',
      }])
      const r = await call(`${encodeURIComponent(videoId)}/otp`, { ttl: 300, annotate, userId: String(viewer.id) })
      return { provider: 'vdocipher', otp: r.otp, playbackInfo: r.playbackInfo }
    },
    async status(videoId) {
      const s = String((await call(encodeURIComponent(videoId))).status ?? '').toLowerCase()
      if (s === 'ready') return 'ready'
      return s.includes('fail') || s.includes('error') ? 'failed' : 'processing'
    },
  }
}

const demo: VideoProvider = {
  name: 'demo',
  playback: async (_id, v) => ({ provider: 'demo', watermark: `${v.name} ${v.phone}` }),
  status: async () => 'ready',
}

export function video(): VideoProvider {
  const secret = process.env.VDOCIPHER_API_SECRET
  return secret ? vdocipher(secret) : demo
}

/** بيقبل اللينك بأي شكل أو الرقم نفسه */
export function youtubeId(input: string): string | null {
  const v = input.trim()
  if (/^[\w-]{11}$/.test(v)) return v
  const m = v.match(/(?:youtu\.be\/|[?&]v=|\/live\/|\/embed\/|studio\.youtube\.com\/video\/)([\w-]{11})(?![\w-])/)
  return m ? m[1] : null
}
