'use client'
import { Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'

/** غامق هو الأساسي. الاختيار في cookie عشان السيرفر يرسم الصفحة باللون الصح من أول مرة */
export function ThemeToggle({ row }: { row?: boolean }) {
  const [light, setLight] = useState(false)
  useEffect(() => setLight(document.documentElement.dataset.theme === 'light'), [])
  const label = light ? 'Switch to dark mode' : 'Switch to light mode'
  return <button type="button" className={row ? 'flex min-h-11 w-full items-center gap-3 rounded-md px-3 hover:bg-sky [&>svg]:text-soft' : 'icon-btn'} aria-label={row ? undefined : label} title={row ? undefined : label} onClick={() => {
    const next = light ? 'dark' : 'light'
    document.documentElement.dataset.theme = next
    document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`
    setLight(!light)
  }}>{light ? <Moon aria-hidden className="size-5" strokeWidth={1.75} /> : <Sun aria-hidden className="size-5" strokeWidth={1.75} />}{row && label}</button>
}
