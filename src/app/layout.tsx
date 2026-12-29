import '@fontsource-variable/alexandria'
import '@fontsource/ibm-plex-sans-arabic/400.css'
import '@fontsource/ibm-plex-sans-arabic/500.css'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import 'katex/dist/katex.min.css'
import './globals.css'
import type { Metadata, Viewport } from 'next'
import { cookies } from 'next/headers'

export const metadata: Metadata = {
  title: { default: 'Road to Italy | IMAT course', template: '%s | IMAT course' },
  description: 'IMAT preparation for studying medicine in Italy: live classes, IMAT-style exams and personal follow-up',
  robots: { index: false },
}
export const viewport: Viewport = { themeColor: '#0d1626', width: 'device-width', initialScale: 1 }

export default async function Layout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get('theme')?.value === 'light' ? 'light' : 'dark'
  return <html lang="en" data-scroll-behavior="smooth" data-theme={theme} suppressHydrationWarning><body>{children}</body></html>
}
