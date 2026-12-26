import { redirect, notFound } from 'next/navigation';
import { requireUser } from '../../../../../lib/auth';
import { q } from '../../../../../lib/db.mjs';
import { teaching } from '../../../../../lib/course';

export default async function Marks({ params, searchParams }) {
  const id = Number((await params).id) || 0;
  const { students } = await teaching(id);
  const { msg } = await searchParams;
  async function save(form) {
    'use server';
    const { user, students } = await teaching(id);
    const term = Number(form.get('term')), title = String(form.get('title')).trim(), max = Number(form.get('max'));
    let n = 0;
    for (const s of students) {
      const raw = form.get(`s${s.id}`), score = Number(raw);
      if (raw !== '' && title && [1, 2, 3].includes(term) && score >= 0 && score <= max)
        n += (await q(`insert into results(course_id,student_id,term,title,score,max,entered_by) values($1,$2,$3,$4,$5,$6,$7)
          on conflict(course_id,student_id,term,title) do update set score=$5,max=$6,entered_by=$7 where results.published_at is null returning id`, [id, s.id, term, title, score, max, user.id])).length;
    }
    redirect(`/courses/${id}/marks?msg=${n} marks saved. Published or out-of-range marks were skipped.`);
  }
  return <><h1>Enter marks</h1><p role="status">{msg}</p><form action={save} className="panel">
    <label>Assessment<input name="title" required /></label><label>Term<select name="term"><option>1</option><option>2</option><option>3</option></select></label><label>Out of<input name="max" type="number" min="1" defaultValue="100" required /></label>
    {students.map(s => <label key={s.id}>{s.first_name} {s.last_name}<input name={`s${s.id}`} type="number" min="0" step="any" /></label>)}<button>Save marks</button></form></>;
}
