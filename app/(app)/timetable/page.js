import { redirect } from 'next/navigation';
import { requireUser } from '../../../lib/auth';
import { pool, q } from '../../../lib/db.mjs';
import { addLesson } from '../../../lib/timetable.mjs';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default async function Timetable({ searchParams }) {
  const user = await requireUser();
  const { msg, cls = '', teacher = '' } = await searchParams;
  const manage = user.permissions.includes('courses.manage');
  const all = manage || user.permissions.includes('results.view');
  async function add(form) {
    'use server';
    const u = await requireUser('courses.manage');
    let msg = 'Lesson added.';
    let made;
    try {
      const d = Object.fromEntries(form), name = String(d.subject).trim();
      const ids = [u.school_id, Number(d.cls), name, Number(d.teacher)];
      let [course] = await q(`select id from courses where school_id=$1 and class_id=$2 and lower(name)=lower($3) and teacher_id=$4 and ended_on is null`, ids);
      if (!course && name) [course] = [made] = await q(`insert into courses(school_id,class_id,name,year,teacher_id) select $1,c.id,$3,$5,t.id from classes c, users t join roles r on r.id=t.role_id
        where c.id=$2 and c.school_id=$1 and t.id=$4 and t.school_id=$1 and r.name='Teacher' returning id`, [...ids, new Date().getFullYear()]);
      await addLesson(pool, u.school_id, { ...d, course: course?.id });
      if (made) msg = 'Lesson added. This is a new course, so add its students under Courses.';
    } catch (e) {
      if (made) await q('delete from courses where id=$1', [made.id]);
      msg = e.code ? 'Not saved. Check the details.' : e.message;
    }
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
    order by l.day,l.starts,k.code`, [user.school_id, all, user.id]);
  const shown = rows.filter(r => (!cls || r.code === cls) && (!teacher || r.teacher === teacher));
  const pick = key => [...new Set(rows.map(r => r[key]))].sort();
  const classes = manage ? await q('select id,code from classes where school_id=$1 order by left(code,1),code', [user.school_id]) : [];
  const teachers = manage ? await q(`select u.id,u.name from users u join roles r on r.id=u.role_id where school_id=$1 and active and r.name='Teacher' order by u.name`, [user.school_id]) : [];
  return <><h1>Timetable</h1><p role="status">{msg}</p>
    {manage && <form action={add} className="panel noprint"><label>Class<select name="cls" required>{classes.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label>
      <label>Subject<input name="subject" required /></label>
      <label>Teacher<select name="teacher" required>{teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      {!teachers.length && <p className="error">Create a user with the Teacher role first, under Users.</p>}
      <label>Day<select name="day">{DAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</select></label>
      <label>Starts<input type="time" name="starts" required /></label><label>Ends<input type="time" name="ends" required /></label><label>Room<input name="room" /></label>
      <label className="show"><input type="checkbox" name="parallel" />Optional subject running alongside another for this class</label><button>Add lesson</button></form>}
    <form className="panel filters noprint"><label>Class<select name="cls" defaultValue={cls}><option value="">All classes</option>{pick('code').map(x => <option key={x}>{x}</option>)}</select></label>
      <label>Teacher<select name="teacher" defaultValue={teacher}><option value="">All teachers</option>{pick('teacher').map(x => <option key={x}>{x}</option>)}</select></label><button>Show</button></form>
    {DAYS.map((day, i) => { const list = shown.filter(r => r.day === i + 1); return list.length > 0 && <div className="panel" key={day}><h2>{day}</h2><table><tbody>
      {list.map(r => <tr key={r.id}><th>{r.starts} to {r.ends}</th><td>{r.code} {r.name}</td><td>{r.teacher}</td><td>{r.room}</td>{manage && <td className="noprint"><form action={remove}><input type="hidden" name="id" value={r.id} /><button>Remove</button></form></td>}</tr>)}</tbody></table></div>; })}
    {!shown.length && <p>No lessons on your timetable yet.</p>}</>;
}
