import { redirect } from 'next/navigation';
import { requireUser } from '../../../lib/auth';
import { pool, q } from '../../../lib/db.mjs';
import { addLesson } from '../../../lib/timetable.mjs';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default async function Timetable({ searchParams }) {
  const user = await requireUser();
  const { msg } = await searchParams;
  const manage = user.permissions.includes('courses.manage');
  const all = manage || user.permissions.includes('results.view');
  async function add(form) {
    'use server';
    const u = await requireUser('courses.manage');
    let msg = 'Lesson added.';
    try { await addLesson(pool, u.school_id, Object.fromEntries(form)); }
    catch (e) { msg = e.code ? 'Not saved. Check the details.' : e.message; }
    redirect(`/timetable?msg=${encodeURIComponent(msg)}`);
  }
  async function remove(form) {
    'use server';
    const u = await requireUser('courses.manage');
    await q('delete from lessons l using courses c where c.id=l.course_id and c.school_id=$1 and l.id=$2', [u.school_id, Number(form.get('id'))]);
    redirect('/timetable');
  }
  const rows = await q(`select l.id,l.day,left(l.starts::text,5) starts,left(l.ends::text,5) ends,l.room,c.name,k.code,u.name teacher
    from lessons l join courses c on c.id=l.course_id join classes k on k.id=c.class_id join users u on u.id=c.teacher_id
    where c.school_id=$1 and c.ended_on is null and ($2 or c.teacher_id=$3 or exists(
      select 1 from course_students m join students s on s.id=m.student_id where m.course_id=c.id and m.left_on is null
      and (s.user_id=$3 or exists(select 1 from student_guardians sg join guardians g on g.id=sg.guardian_id where sg.student_id=s.id and g.user_id=$3))))
    order by l.day,l.starts,k.id`, [user.school_id, all, user.id]);
  const courses = manage ? await q('select c.id,c.name,k.code from courses c join classes k on k.id=c.class_id where c.school_id=$1 and c.ended_on is null order by k.id,c.name', [user.school_id]) : [];
  return <><h1>Timetable</h1><p role="status">{msg}</p>
    {manage && <form action={add} className="panel noprint"><label>Course<select name="course">{courses.map(c => <option key={c.id} value={c.id}>{c.code} {c.name}</option>)}</select></label>
      <label>Day<select name="day">{DAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</select></label>
      <label>Starts<input type="time" name="starts" required /></label><label>Ends<input type="time" name="ends" required /></label><label>Room<input name="room" /></label>
      <label className="show"><input type="checkbox" name="parallel" />Optional subject running alongside another for this class</label><button>Add lesson</button></form>}
    {DAYS.map((day, i) => { const list = rows.filter(r => r.day === i + 1); return list.length > 0 && <div className="panel" key={day}><h2>{day}</h2><table><tbody>
      {list.map(r => <tr key={r.id}><th>{r.starts} to {r.ends}</th><td>{r.code} {r.name}</td><td>{r.teacher}</td><td>{r.room}</td>{manage && <td className="noprint"><form action={remove}><input type="hidden" name="id" value={r.id} /><button>Remove</button></form></td>}</tr>)}</tbody></table></div>; })}
    {!rows.length && <p>No lessons on your timetable yet.</p>}</>;
}
