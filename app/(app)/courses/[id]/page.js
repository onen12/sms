import { redirect } from 'next/navigation';
import { requireUser } from '../../../../lib/auth';
import { q } from '../../../../lib/db.mjs';
import Link from 'next/link';
import { notFound } from 'next/navigation';

async function courseFor(id) {
  const user = await requireUser();
  const manage = user.permissions.includes('courses.manage');
  const [c] = await q('select * from courses where id=$1 and school_id=$2', [id, user.school_id]);
  if (!c || !manage && !(user.role === 'Teacher' && c.teacher_id === user.id)) notFound();
  return { c, manage };
}

export default async function Course({ params }) {
  const id = Number((await params).id) || 0;
  const { c, manage } = await courseFor(id);
  async function change(form) {
    'use server';
    const { c, manage } = await courseFor(id);
    if (!manage) notFound();
    const what = form.get('what'), student = Number(form.get('student'));
    if (what === 'add' && !c.ended_on) await q(`insert into course_students(course_id,student_id) select $1,id from students where id=$2 and class_id=$3 and status='active' on conflict do nothing`, [id, student, c.class_id]);
    if (what === 'all' && !c.ended_on) await q(`insert into course_students(course_id,student_id) select $1,id from students where class_id=$2 and status='active' on conflict do nothing`, [id, c.class_id]);
    if (what === 'remove') await q('update course_students set left_on=current_date where course_id=$1 and student_id=$2 and left_on is null', [id, student]);
    if (what === 'end') {
      await q('update courses set ended_on=current_date where id=$1', [id]);
      await q('update course_students set left_on=current_date where course_id=$1 and left_on is null', [id]);
    }
    redirect(`/courses/${id}`);
  }
  const rows = await q(`select m.id,m.student_id,m.joined_on,m.left_on,s.first_name,s.last_name,s.admission_number from course_students m
    join students s on s.id=m.student_id where course_id=$1 order by m.left_on nulls first,s.last_name`, [id]);
  const free = manage && !c.ended_on ? await q(`select id,first_name,last_name from students s where class_id=$1 and status='active' and not exists(
    select 1 from course_students m where m.course_id=$2 and m.student_id=s.id and m.left_on is null) order by last_name`, [c.class_id, id]) : [];
  const button = (what, label, student) => <form action={change}><input type="hidden" name="what" value={what} /><input type="hidden" name="student" value={student || ''} /><button>{label}</button></form>;
  async function publish() {
    'use server';
    const u = await requireUser('results.publish');
    await q('update results r set published_at=now() from courses c where c.id=r.course_id and c.id=$1 and c.school_id=$2 and r.published_at is null', [id, u.school_id]);
    redirect(`/courses/${id}`);
  }
  const me = await requireUser();
  return <><h1>{c.name}, {c.year}</h1>
    {!c.ended_on && (c.teacher_id === me.id || me.permissions.includes('users.manage')) && <p><Link className="button" href={`/courses/${id}/register`}>Take attendance</Link> <Link className="button" href={`/courses/${id}/marks`}>Enter marks</Link></p>}
    {me.permissions.includes('results.publish') && <form action={publish}><button>Publish saved marks to parents</button></form>}{free.length > 0 && <form action={change} className="panel"><input type="hidden" name="what" value="add" />
    <label>Add student<select name="student">{free.map(s => <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>)}</select></label><button>Add to course</button></form>}
    {free.length > 0 && button('all', `Add all ${free.length} remaining students in the class`)}
    <div className="panel"><h2>Everyone who has attended</h2><table><thead><tr><th>Student</th><th>Joined</th><th>Left</th><th></th></tr></thead><tbody>
    {rows.map(m => <tr key={m.id}><td>{m.left_on ? `${m.first_name} ${m.last_name}` : <Link href={`/students/${m.student_id}`}>{m.first_name} {m.last_name}</Link>}<br />{m.admission_number}</td>
      <td>{m.joined_on}</td><td>{m.left_on || 'Attending'}</td><td>{manage && !m.left_on && button('remove', 'Remove', m.student_id)}</td></tr>)}</tbody></table></div>
    {manage && !c.ended_on && button('end', 'End this course')}</>;
}
