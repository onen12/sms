import NavLink from '../nav';
import { redirect } from 'next/navigation';
import { requireUser, signOut } from '../../lib/auth';

export default async function Shell({ children }) {
  const user = await requireUser();
  async function logout() { 'use server'; await signOut(); redirect('/login'); }
  return <div className="shell"><header><strong>{user.school}</strong><NavLink href="/">Dashboard</NavLink>
    {user.permissions.includes('students.view') && <NavLink href="/students">Students</NavLink>}
    {(user.role === 'Teacher' || user.permissions.includes('courses.manage')) && <NavLink href="/courses">Courses</NavLink>}
    {user.permissions.includes('users.manage') && <NavLink href="/users">Users</NavLink>}{user.permissions.includes('fees.view') && <NavLink href="/fees">Fees</NavLink>}{user.permissions.includes('announce') && <NavLink href="/school">Requirements and grading</NavLink>}{user.permissions.includes('students.manage') && <NavLink href="/promotion">Promotion</NavLink>}<NavLink href="/timetable">Timetable</NavLink><NavLink href="/account">Password</NavLink>
    <form action={logout}><button>Sign out</button></form></header><main>{children}</main></div>;
}
