import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser, signOut } from '../../lib/auth';

export default async function Shell({ children }) {
  const user = await requireUser();
  async function logout() { 'use server'; await signOut(); redirect('/login'); }
  return <><header><strong>{user.school}</strong><Link href="/">Dashboard</Link>
    {user.permissions.includes('students.view') && <Link href="/students">Students</Link>}
    {(user.role === 'Teacher' || user.permissions.includes('courses.manage')) && <Link href="/courses">Courses</Link>}
    {user.permissions.includes('users.manage') && <Link href="/users">Users</Link>}{user.permissions.includes('fees.view') && <Link href="/fees">Fees</Link>}<Link href="/account">Password</Link>
    <form action={logout}><button>Sign out</button></form></header><main>{children}</main></>;
}
