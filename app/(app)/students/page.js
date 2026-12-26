import Link from 'next/link';
import { requireUser } from '../../../lib/auth';
import { q } from '../../../lib/db.mjs';

export default async function Students({ searchParams }) {
  const user = await requireUser('students.view');
  const { search = '' } = await searchParams;
  const rows = await q(`select s.*, c.code from students s left join classes c on c.id=s.class_id where s.school_id=$1
    and concat_ws(' ',first_name,last_name,admission_number,lin) ilike $2 order by s.id desc limit 50`, [user.school_id, `%${search}%`]);
  return <><h1>Students</h1>
    {user.permissions.includes('students.manage') && <p><Link className="button" href="/students/new">Register student</Link></p>}
    <form><label>Search by name, admission number or LIN<input name="search" defaultValue={search} /></label></form>
    <div className="panel">{rows.length ? <table><thead><tr><th>Name</th><th>Admission number</th><th>Class</th></tr></thead><tbody>
      {rows.map(s => <tr key={s.id}><td><Link href={`/students/${s.id}`}>{s.first_name} {s.last_name}</Link></td><td>{s.admission_number}</td><td>{s.code}</td></tr>)}
    </tbody></table> : <p>No students found. The newest 50 matches appear here.</p>}</div></>;
}
