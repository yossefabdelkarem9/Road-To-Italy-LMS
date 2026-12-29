'use client'
import { Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'

/** غامق هو الأساسي. الاختيار في cookie عشان السيرفر يرسم الصفحة باللون الصح من أول مرة */
export function ThemeToggle() {
  const [light, setLight] = useState(false)
  useEffect(() => setLight(document.documentElement.dataset.theme === 'light'), [])
  const label = light ? 'Switch to dark mode' : 'Switch to light mode'
  return <button type="button" className="icon-btn" aria-label={label} title={label} onClick={() => {
    const next = light ? 'dark' : 'light'
    document.documentElement.dataset.theme = next
    document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`
    setLight(!light)
  }}>{light ? <Moon aria-hidden className="size-5" strokeWidth={1.75} /> : <Sun aria-hidden className="size-5" strokeWidth={1.75} />}</button>
}
