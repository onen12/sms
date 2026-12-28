import { redirect, notFound } from 'next/navigation';
import { requireUser } from '../../../../../lib/auth';
import { pool, q } from '../../../../../lib/db.mjs';
import { update } from '../../../../../lib/students.mjs';

export default async function Edit({ params, searchParams }) {
  const user = await requireUser('students.manage');
  const id = Number((await params).id) || 0;
  const { msg } = await searchParams;
  const [s] = await q('select * from students where id=$1 and school_id=$2', [id, user.school_id]);
  if (!s) notFound();
  async function save(form) {
    'use server';
    const u = await requireUser('students.manage');
    let msg = 'Saved.';
    try { await update(pool, u, id, Object.fromEntries(form)); }
    catch (e) { msg = e.code === '23505' ? 'That LIN belongs to another student.' : e.code ? 'Not saved. Check the details.' : e.message; }
    redirect(`/students/${id}/edit?msg=${msg}`);
  }
  async function guardian(form) {
    'use server';
    const u = await requireUser('students.manage');
    const name = String(form.get('name')).trim(), phone = String(form.get('phone')).trim();
    let msg = 'Saved.';
    if (name && phone) try {
      await q('update guardians set name=$1,phone=$2 where id=$3 and school_id=$4 and id in (select guardian_id from student_guardians where student_id=$5)', [name, phone, Number(form.get('gid')), u.school_id, id]);
    } catch { msg = 'Another guardian already has that name and phone.'; }
    redirect(`/students/${id}/edit?msg=${msg}`);
  }
  const classes = await q('select id,code from classes where school_id=$1 order by left(code,1),code', [user.school_id]);
  const guardians = await q('select g.* from guardians g join student_guardians x on x.guardian_id=g.id where x.student_id=$1', [id]);
  return <><h1>Edit {s.first_name} {s.last_name}</h1><p role="status">{msg}</p><form action={save} className="panel" key={JSON.stringify(s)}>
    <label>First name<input name="first_name" defaultValue={s.first_name} required /></label><label>Last name<input name="last_name" defaultValue={s.last_name} required /></label>
    <label>Gender<select name="gender" defaultValue={s.gender || ''}><option value="">Not recorded</option><option>Female</option><option>Male</option></select></label>
    <label>Date of birth<input type="date" name="date_of_birth" defaultValue={s.date_of_birth || ''} /></label>
    <label>Class (changing it removes the student from current courses)<select name="class_id" defaultValue={s.class_id || ''}><option value="">None</option>{classes.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label>
    <label>Day or boarding<select name="residence" defaultValue={s.residence}><option>Day</option><option>Boarding</option></select></label>
    <label>Dormitory (boarders only)<input name="dormitory" defaultValue={s.dormitory || ''} /></label>
    <label>LIN<input name="lin" defaultValue={s.lin || ''} /></label><button>Save changes</button></form>
    {guardians.map(g => <form action={guardian} className="panel" key={g.id + g.name + g.phone}><input type="hidden" name="gid" value={g.id} /><label>Guardian name<input name="name" defaultValue={g.name} required /></label><label>Phone<input name="phone" defaultValue={g.phone} required /></label><button>Save guardian</button></form>)}</>;
}
