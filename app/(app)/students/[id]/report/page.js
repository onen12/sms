import { redirect, notFound } from 'next/navigation';
import { requireUser } from '../../../../../lib/auth';
import { q } from '../../../../../lib/db.mjs';
import { accessTo } from '../../../../../lib/access.mjs';

export default async function Report({ params }) {
  const user = await requireUser();
  const id = Number((await params).id) || 0;
  const access = await accessTo(user, id);
  if (!access || access !== 'own' && access !== 'course' && !user.permissions.includes('results.view')) notFound();
  const only = access === 'course' ? user.id : null; // a teacher sees their own course only
  const marks = await q(`select r.*,c.name,c.year from results r join courses c on c.id=r.course_id where student_id=$1
    and ($2::int is null and r.published_at is not null or c.teacher_id=$2) order by c.year desc,term desc,c.name`, [id, only]);
  const days = await q(`select c.name,c.year,a.status,count(*)::int n from attendance a join courses c on c.id=a.course_id where student_id=$1
    and ($2::int is null or c.teacher_id=$2) group by c.name,c.year,a.status order by c.year desc,c.name,a.status`, [id, only]);
  return <><h1>Attendance and results</h1><div className="panel"><h2>Results</h2><table><thead><tr><th>Subject</th><th>Term</th><th>Assessment</th><th>Mark</th></tr></thead><tbody>
    {marks.map(m => <tr key={m.id}><td>{m.name}</td><td>{m.term}, {m.year}</td><td>{m.title}{!m.published_at && ' (not yet published)'}</td><td>{m.score}/{m.max}</td></tr>)}</tbody></table>{!marks.length && <p>No results published yet.</p>}</div>
    <div className="panel"><h2>Attendance</h2><table><tbody>{days.map(d => <tr key={d.name + d.year + d.status}><td>{d.name}, {d.year}</td><td>{d.status}</td><td>{d.n}</td></tr>)}</tbody></table>{!days.length && <p>No attendance recorded yet.</p>}</div></>;
}
