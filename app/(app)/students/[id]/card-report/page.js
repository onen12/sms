import { redirect, notFound } from 'next/navigation';
import { requireUser } from '../../../../../lib/auth';
import { q } from '../../../../../lib/db.mjs';
import { accessTo } from '../../../../../lib/access.mjs';

async function open(id) {
  const user = await requireUser();
  const access = await accessTo(user, id);
  if (!access || access !== 'own' && !user.permissions.includes('results.view')) notFound();
  return user;
}

export default async function ReportCard({ params, searchParams }) {
  const id = Number((await params).id) || 0;
  const user = await open(id);
  const sp = await searchParams;
  const year = Number(sp.year) || new Date().getFullYear(), term = [1, 2, 3].includes(Number(sp.term)) ? Number(sp.term) : 1;
  const comment_allowed = user.permissions.includes('results.publish');
  async function save(form) {
    'use server';
    const u = await open(id);
    const body = String(form.get('body')).trim().slice(0, 500);
    if (u.permissions.includes('results.publish') && body) await q('insert into report_comments values($1,$2,$3,$4) on conflict(student_id,year,term) do update set body=$4', [id, year, term, body]);
    redirect(`/students/${id}/card-report?year=${year}&term=${term}`);
  }
  const [s] = await q('select s.*,c.code from students s left join classes c on c.id=s.class_id where s.id=$1', [id]);
  const rows = await q(`select c.id,c.name,round(avg(r.score/r.max*100))::int mark from results r join courses c on c.id=r.course_id
    where r.student_id=$1 and c.year=$2 and r.term=$3 and r.published_at is not null group by c.id order by c.name`, [id, year, term]);
  const bands = await q('select * from grade_bands where school_id=$1 order by min_mark desc', [user.school_id]);
  const [comment] = await q('select body from report_comments where student_id=$1 and year=$2 and term=$3', [id, year, term]);
  return <><form className="noprint"><label>Year<input name="year" type="number" defaultValue={year} /></label><label>Term<select name="term" defaultValue={term}><option>1</option><option>2</option><option>3</option></select></label><button>Show</button></form>
    <div className="panel"><h1>{user.school}</h1><h2>Report card, term {term}, {year}</h2><p>{s.first_name} {s.last_name}, {s.admission_number}, class {s.code}</p>
      <table><thead><tr><th>Subject</th><th>Average %</th><th>Grade</th></tr></thead><tbody>{rows.map(r => <tr key={r.id}><td>{r.name}</td><td>{r.mark}</td><td>{bands.find(b => r.mark >= b.min_mark)?.grade || '-'}</td></tr>)}</tbody></table>
      {!rows.length && <p>No published results for this term.</p>}<p><strong>Head teacher’s comment:</strong> {comment?.body || ''}</p></div>
    {comment_allowed && <form action={save} className="panel noprint" key={`${year}-${term}`}><label>Head teacher’s comment<input name="body" defaultValue={comment?.body} required /></label><button>Save comment</button></form>}
    <p>To print or save as PDF, press Ctrl+P.</p></>;
}
