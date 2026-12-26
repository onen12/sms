import { redirect } from 'next/navigation';
import { requireUser } from '../../../lib/auth';
import { q } from '../../../lib/db.mjs';
import bcrypt from 'bcryptjs';

export default async function Account({ searchParams }) {
  await requireUser();
  const { msg } = await searchParams;
  async function save(form) {
    'use server';
    const u = await requireUser();
    const [row] = await q('select password_hash from users where id=$1', [u.id]);
    const next = String(form.get('next'));
    if (next.length < 12 || !await bcrypt.compare(String(form.get('current')), row.password_hash)) redirect('/account?msg=Not changed. Check the current password and use 12 characters or more.');
    await q('update users set password_hash=$1 where id=$2', [await bcrypt.hash(next, 12), u.id]);
    redirect('/account?msg=Password changed.');
  }
  return <form action={save} className="panel"><h1>Change password</h1><p role="status">{msg}</p><label>Current password<input type="password" name="current" required /></label><label>New password<input type="password" name="next" minLength={12} required /></label><button>Change password</button></form>;
}
