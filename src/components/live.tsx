'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import type { Playback } from '@/lib/video'

/** نبضة كل 30 ثانية: بتسجل الحضور، وبتحدث الصفحة لما الحصة تبدأ أو تخلص */
export function LiveWatch({ id, status, recording }: { id: number; status: string; recording: string }) {
  const router = useRouter()
  useEffect(() => {
    const beat = async () => {
      const r = await fetch(`/api/sessions/${id}/heartbeat`, { method: 'POST' }).then((x) => (x.ok ? x.json() : null), () => null)
      if (r && (r.status !== status || r.recording !== recording)) router.refresh()
    }
    beat()
    const t = setInterval(beat, 30_000)
    return () => clearInterval(t)
  }, [id, status, recording, router])
  return null
}

export function Player({ id }: { id: number }) {
  const [play, setPlay] = useState<Playback>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function start() {
    setBusy(true); setError('')
    try {
      const res = await fetch(`/api/sessions/${id}/playback`, { method: 'POST' })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error.message)
      setPlay(body)
    } catch (e) { setError(e instanceof TypeError ? 'مفيش نت. جرب تاني لما يرجع.' : (e as Error).message) }
    setBusy(false)
  }
  if (play?.provider === 'vdocipher')
    return <iframe title="تسجيل الحصة" className="aspect-video w-full rounded-xl" allow="encrypted-media; fullscreen" allowFullScreen src={`https://player.vdocipher.com/v2/?otp=${encodeURIComponent(play.otp)}&playbackInfo=${encodeURIComponent(play.playbackInfo)}`} />
  return (
    <div className="relative grid aspect-video place-content-center justify-items-center gap-3 overflow-hidden rounded-xl bg-pine-deep p-4 text-center text-white">
      {play ? <>
        <p className="font-display text-lg">مشغل تجريبي</p><p className="text-sm text-white/80">الفيديو الحقيقي بيظهر هنا بعد ربط VdoCipher</p>
        <span className="watermark absolute whitespace-nowrap text-sm text-white/60">{play.watermark}</span>
        <style>{`.watermark{animation:wm 24s linear infinite}@keyframes wm{0%{top:12%;left:6%}25%{top:70%;left:45%}50%{top:30%;left:55%}75%{top:80%;left:10%}100%{top:12%;left:6%}}`}</style>
      </> : <><button className="btn bg-white text-pine-deep hover:bg-leaf" onClick={start} disabled={busy}>{busy ? 'ثواني...' : 'شغّل التسجيل'}</button><p className="text-sm text-white/80">اسمك ورقمك بيظهروا على الفيديو</p>{error && <p role="alert" className="rounded-lg bg-blush px-3 py-1 text-sm text-rosso">{error}</p>}</>}
    </div>
  )
}
