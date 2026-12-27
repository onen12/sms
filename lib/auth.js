import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createHash, randomBytes } from 'crypto';
import bcrypt from 'bcryptjs';
import { q } from './db.mjs';

const hash = t => createHash('sha256').update(t).digest('hex');

export async function signIn(email, password) {
  const [u] = await q('select * from users where email=$1 and active and (locked_until is null or locked_until<now())', [email.trim().toLowerCase()]);
  if (!u) return false;
  if (!await bcrypt.compare(password, u.password_hash)) {
    await q(`update users set failed_logins=failed_logins+1, locked_until=case when failed_logins>=4 then now()+interval '15 minutes' end where id=$1`, [u.id]);
    return false;
  }
  await q('update users set failed_logins=0, locked_until=null where id=$1', [u.id]);
  const token = randomBytes(32).toString('hex');
  await q(`insert into sessions values($1,$2,now()+interval '8 hours')`, [hash(token), u.id]);
  (await cookies()).set('session', token, { httpOnly: true, sameSite: 'lax', secure: process.env.INSECURE_COOKIE !== '1', maxAge: 28800, path: '/' });
  return true;
}

export async function signOut() {
  const jar = await cookies();
  await q('delete from sessions where token_hash=$1', [hash(jar.get('session')?.value || '')]);
  jar.delete('session');
}

export async function requireUser(permission) {
  const token = (await cookies()).get('session')?.value;
  const [u] = token ? await q(`select u.id,u.name,u.school_id,r.name role,r.permissions,s.name school from sessions x
    join users u on u.id=x.user_id and u.active join roles r on r.id=u.role_id join schools s on s.id=u.school_id
    where x.token_hash=$1 and x.expires_at>now()`, [hash(token)]) : [];
  if (!u) redirect('/login');
  if (permission && !u.permissions.includes(permission)) redirect('/');
  return u;
}
