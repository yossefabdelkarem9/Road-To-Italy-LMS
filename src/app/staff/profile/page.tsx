import { AccountForms } from '@/components/account-forms'
import { Page } from '@/components/ui'
import { requireRole } from '@/lib/session'

export const metadata = { title: 'My profile' }
export default async function Profile() {
  const user = await requireRole('staff')
  return <Page title="My profile" sub={<>{user.full_name}, {user.is_owner ? 'platform owner' : 'admin'}, <bdi className="num">{user.phone}</bdi></>}><AccountForms email={user.email} /></Page>
}
