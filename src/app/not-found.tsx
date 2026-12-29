import Link from 'next/link'

export default function NotFound() {
  return <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 px-4"><h1>الصفحة دي مش موجودة</h1><p>ممكن اللينك يكون قديم، أو الصفحة مش من صلاحيات حسابك.</p><Link className="btn w-fit" href="/">ارجع للرئيسية</Link></main>
}
