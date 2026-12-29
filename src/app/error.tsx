'use client'
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 px-4"><h1>Something went wrong on our side</h1><p>Your saved work is safe. Try again, and contact the team if it keeps happening.</p><button className="btn w-fit" onClick={reset}>Try again</button></main>
}
