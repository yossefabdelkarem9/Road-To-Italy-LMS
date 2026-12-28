'use client'
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 px-4"><h1>حصلت مشكلة عندنا</h1><p>شغلك المحفوظ مش بيضيع. جرب تاني، ولو اتكررت كلم الفريق.</p><button className="btn w-fit" onClick={reset}>جرب تاني</button></main>
}
