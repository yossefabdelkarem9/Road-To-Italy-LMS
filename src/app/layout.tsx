import '@fontsource-variable/alexandria'
import '@fontsource/ibm-plex-sans-arabic/400.css'
import '@fontsource/ibm-plex-sans-arabic/500.css'
import '@fontsource/ibm-plex-sans-arabic/600.css'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import 'katex/dist/katex.min.css'
import './globals.css'
import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = {
  title: { default: 'الطريق لإيطاليا | كورس IMAT', template: '%s | كورس IMAT' },
  description: 'كورس تحضير IMAT بالعربي لدراسة الطب في إيطاليا: حصص لايف وامتحانات بنظام IMAT ومتابعة',
  robots: { index: false },
}
export const viewport: Viewport = { themeColor: '#0b2c61', width: 'device-width', initialScale: 1 }

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>
}
