import Link from 'next/link';
import { requireUser } from '../../../lib/auth';
import { q } from '../../../lib/db.mjs';

export default async function Students({ searchParams }) {
  const user = await requireUser('students.view');
  const { search = '', section = '', residence = '', cls = '' } = await searchParams;
  const rows = await q(`select s.*, c.code from students s left join classes c on c.id=s.class_id where s.school_id=$1
    and concat_ws(' ',first_name,last_name,admission_number,lin) ilike $2 and ($3='' or left(c.code,1)=$3) and ($4='' or s.residence=$4)
    and ($5=0 or c.id=$5) order by s.last_name,s.first_name limit 100`, [user.school_id, `%${search}%`, section, residence, Number(cls) || 0]);
  const classes = await q('select id,code from classes where school_id=$1 order by left(code,1),code', [user.school_id]);
  return <><div className="title"><h1>Students</h1>{user.permissions.includes('students.manage') && <Link className="button" href="/students/new">Register student</Link>}</div>
    <form className="panel filters"><label>Name, number or LIN<input name="search" defaultValue={search} /></label>
      <label>Section<select name="section" defaultValue={section}><option value="">All</option><option value="P">Primary</option><option value="S">Secondary</option></select></label>
      <label>Class<select name="cls" defaultValue={cls}><option value="">All</option>{classes.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label>
      <label>Day or boarding<select name="residence" defaultValue={residence}><option value="">All</option><option>Day</option><option>Boarding</option></select></label><button>Filter</button></form>
    <div className="panel">{rows.length ? <table><thead><tr><th>Name</th><th>Admission number</th><th>Class</th><th>Type</th><th>Status</th></tr></thead><tbody>
      {rows.map(s => <tr key={s.id}><td><Link href={`/students/${s.id}`}>{s.first_name} {s.last_name}</Link></td><td>{s.admission_number}</td><td>{s.code}</td><td><span className={s.residence === 'Boarding' ? 'tag sun' : 'tag'}>{s.residence}</span></td><td>{s.status}</td></tr>)}
    </tbody></table> : <p>No students match. Change the filters, or register a student.</p>}</div></>;
}
