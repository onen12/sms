import { redirect } from 'next/navigation';
import { requireUser } from '../../../lib/auth';
import { q } from '../../../lib/db.mjs';
import Link from 'next/link';

export default async function Courses() {
  const user = await requireUser();
  const manage = user.permissions.includes('courses.manage');
  if (!manage && user.role !== 'Teacher') redirect('/');
  async function add(form) {
    'use server';
    const u = await requireUser('courses.manage');
    await q(`insert into courses(school_id,class_id,name,year,teacher_id) select $1,c.id,$3,$4,t.id from classes c, users t join roles r on r.id=t.role_id
      where c.id=$2 and c.school_id=$1 and t.id=$5 and t.school_id=$1 and r.name='Teacher' and $3<>''`,
      [u.school_id, Number(form.get('class')), String(form.get('name')).trim(), Number(form.get('year')), Number(form.get('teacher'))]);
    redirect('/courses');
  }
  const list = await q(`select c.*,k.code,u.name teacher from courses c join classes k on k.id=c.class_id join users u on u.id=c.teacher_id
    where c.school_id=$1 and ($2 or c.teacher_id=$3) order by c.year desc,left(k.code,1),k.code,c.name`, [user.school_id, manage, user.id]);
  const classes = await q('select id,code from classes where school_id=$1 order by left(code,1),code', [user.school_id]);
  const teachers = await q(`select u.id,u.name from users u join roles r on r.id=u.role_id where school_id=$1 and active and r.name='Teacher'`, [user.school_id]);
  return <><h1>Courses</h1>{manage && <form action={add} className="panel"><label>Subject<input name="name" required /></label>
    <label>Class<select name="class">{classes.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label>
    <label>Teacher<select name="teacher" required>{teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    <label>Year<input name="year" type="number" defaultValue={new Date().getFullYear()} required /></label><button>Create course</button></form>}
    <div className="panel">{list.map(c => <p key={c.id}><Link href={`/courses/${c.id}`}>{c.code} {c.name}, {c.year}</Link>: {c.teacher}{c.ended_on && ' (ended)'}</p>)}{!list.length && <p>No courses yet.</p>}</div></>;
}
