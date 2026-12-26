import { redirect } from 'next/navigation';
import { requireUser } from '../../../lib/auth';
import { q } from '../../../lib/db.mjs';
import bcrypt from 'bcryptjs';
import { ROLES } from '../../../lib/access.mjs';

export default async function Users({ searchParams }) {
  const me = await requireUser('users.manage');
  const { msg } = await searchParams;
  async function add(form) {
    'use server';
    const u = await requireUser('users.manage');
    const [name, email, password, role] = ['name', 'email', 'password', 'role'].map(k => String(form.get(k) || '').trim());
    const link = role === 'Parent' ? ['guardians', Number(form.get('guardian'))] : role === 'Student' ? ['students', Number(form.get('student'))] : null;
    if (!name || !email || password.length < 12 || !(role in ROLES) || link && !link[1]) redirect('/users?msg=Fill every field. Parents and students must be linked to a record.');
    const [made] = await q(`insert into users(school_id,role_id,name,email,password_hash) select $1,id,$2,$3,$4 from roles where name=$5 on conflict(email) do nothing returning id`,
      [u.school_id, name, email.toLowerCase(), await bcrypt.hash(password, 12), role]);
    if (made && link) await q(`update ${link[0]} set user_id=$1 where id=$2 and school_id=$3 and user_id is null`, [made.id, link[1], u.school_id]);
    redirect(made ? '/users?msg=User created.' : '/users?msg=That email is already used.');
  }
  async function toggle(form) {
    'use server';
    const u = await requireUser('users.manage');
    const id = Number(form.get('id'));
    if (id !== u.id) {
      await q('update users set active=not active where id=$1 and school_id=$2', [id, u.school_id]);
      await q('delete from sessions where user_id=$1 and user_id in (select id from users where school_id=$2 and not active)', [id, u.school_id]);
    }
    redirect('/users');
  }
  const list = await q('select u.id,u.name,u.email,u.active,r.name role from users u join roles r on r.id=u.role_id where school_id=$1 order by u.name', [me.school_id]);
  const guardians = await q('select id,name,phone from guardians where school_id=$1 and user_id is null order by name', [me.school_id]);
  const students = await q(`select id,admission_number from students where school_id=$1 and user_id is null order by id desc`, [me.school_id]);
  return <><h1>Users</h1><p role="status">{msg}</p><form action={add} className="panel">
    <label>Name<input name="name" required /></label><label>Email<input name="email" type="email" required /></label><label>Temporary password<input name="password" minLength={12} required /></label>
    <label>Role<select name="role">{Object.keys(ROLES).map(r => <option key={r}>{r}</option>)}</select></label>
    <label>Guardian (parent accounts only)<select name="guardian"><option value="">None</option>{guardians.map(g => <option key={g.id} value={g.id}>{g.name}, {g.phone}</option>)}</select></label>
    <label>Student (student accounts only)<select name="student"><option value="">None</option>{students.map(s => <option key={s.id} value={s.id}>{s.admission_number}</option>)}</select></label>
    <button>Create user</button></form>
    <div className="panel"><table><tbody>{list.map(u => <tr key={u.id}><td>{u.name}<br />{u.email}</td><td>{u.role}</td><td>{u.id !== me.id && <form action={toggle}><input type="hidden" name="id" value={u.id} /><button>{u.active ? 'Disable' : 'Enable'}</button></form>}</td></tr>)}</tbody></table></div></>;
}
