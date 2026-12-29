import Link from 'next/link'

export default function NotFound() {
  return <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 px-4"><h1>This page does not exist</h1><p>The link may be old, or your account may not have access to it.</p><Link className="btn w-fit" href="/">Back to home</Link></main>
}
