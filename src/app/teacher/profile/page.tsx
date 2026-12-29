import Link from 'next/link'
import { profileAction } from '@/app/actions/shared'
import { AccountForms } from '@/components/account-forms'
import { ActionForm } from '@/components/action-form'
import { Area, Input, Page, Section } from '@/components/ui'
import { requireRole } from '@/lib/session'
import { getProfile } from '@/modules/auth'

export const metadata = { title: 'My profile' }
export default async function Profile() {
  const user = await requireRole('teacher')
  const p = await getProfile(user.id)
  return <Page title="My profile" sub={<>{user.full_name}, <bdi className="num">{user.phone}</bdi></>} actions={<Link className="btn btn-line" href={`/teachers/${user.id}`}>See my public page</Link>}>
    <Section title="Public page" note="Students read this when they choose a teacher"><ActionForm action={profileAction} submit="Save profile"><Input label="What you teach" name="headline" maxLength={80} defaultValue={p.headline ?? ''} placeholder="Cell biology and genetics" /><Area label="About you" hint="Your experience and how you teach, in a few sentences" name="bio" maxLength={1200} rows={5} dir="auto" defaultValue={p.bio ?? ''} /></ActionForm></Section>
    <AccountForms email={user.email} /></Page>
}
