import Link from 'next/link'

export default function NotFound() {
  return <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 px-4"><h1>المحطة دي مش على الخط</h1><p>الصفحة مش موجودة، أو مش من صلاحياتك.</p><Link className="btn w-fit" href="/">ارجع للرئيسية</Link></main>
}
