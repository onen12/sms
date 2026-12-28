import { redirect, notFound } from 'next/navigation';
import { requireUser } from '../../../lib/auth';
import { pool, q } from '../../../lib/db.mjs';
import { promote } from '../../../lib/students.mjs';

export default async function Promotion({ searchParams }) {
  const user = await requireUser('students.manage');
  const sp = await searchParams;
  const classes = await q('select id,code from classes where school_id=$1 order by left(code,1),code', [user.school_id]);
  const from = Number(sp.from) || classes[0]?.id || 0;
  const year = Number(new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' }).slice(0, 4));
  const next = classes[classes.findIndex(c => c.id === from) + 1];
  const students = await q(`select id,first_name,last_name from students where school_id=$1 and class_id=$2 and status='active' and promoted_year is distinct from $3 order by last_name`, [user.school_id, from, year]);
  async function move(form) {
    'use server';
    const u = await requireUser('students.manage');
    let msg;
    try { msg = `${await promote(pool, u, from, form.get('to'), form.getAll('id').map(Number), year)} students moved.`; }
    catch (e) { msg = e.code ? 'Nothing was moved.' : e.message; }
    redirect(`/promotion?from=${from}&msg=${msg}`);
  }
  return <><h1>End of year promotion, {year}</h1><p role="status">{sp.msg}</p>
    <form className="panel"><label>Class to promote<select name="from" defaultValue={from}>{classes.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label><button>Show class</button></form>
    {students.length ? <form action={move} className="panel" key={from}><p>Untick anyone who is repeating. This cannot be undone in one step.</p>
      {students.map(s => <label className="show" key={s.id}><input type="checkbox" name="id" value={s.id} defaultChecked />{s.first_name} {s.last_name}</label>)}
      <label>Move to<select name="to" defaultValue={next?.id || 'completed'}>{classes.filter(c => c.id !== from).map(c => <option key={c.id} value={c.id}>{c.code}</option>)}<option value="completed">Completed school</option></select></label>
      <label className="show"><input type="checkbox" required />I have checked this list</label><button>Move ticked students</button></form>
      : <p>No students in this class are waiting for promotion this year.</p>}</>;
}
