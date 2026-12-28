import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser } from '../../lib/auth';
import { q } from '../../lib/db.mjs';

export default async function Dashboard() {
  const user = await requireUser();
  const [school] = await q('select level from schools where id=$1', [user.school_id]);
  if (!school.level && user.permissions.includes('users.manage')) redirect('/setup');
  const news = await q('select * from announcements where school_id=$1 order by id desc limit 5', [user.school_id]);
  async function post(form) {
    'use server';
    const u = await requireUser('announce');
    const body = String(form.get('body')).trim().slice(0, 500);
    if (body) await q('insert into announcements(school_id,body) values($1,$2)', [u.school_id, body]);
    redirect('/');
  }
  const board = <div className="panel"><h2>Announcements</h2>{news.map(a => <p key={a.id}>{a.created_at}: {a.body}</p>)}{!news.length && <p>None yet.</p>}
    {user.permissions.includes('announce') && <form action={post}><label>New announcement, visible to everyone<input name="body" required /></label><button>Post announcement</button></form>}</div>;
  if (user.role === 'Teacher') return <><p><Link className="button" href="/courses">My courses</Link></p>{board}</>;
  if (!user.permissions.includes('students.view')) {
    if (!['Parent', 'Student'].includes(user.role)) return <><h1>{user.role}</h1><p>Your work screens are not built yet.</p>{board}</>;
    const own = await q(`select id,first_name,last_name from students s where s.school_id=$1 and (s.user_id=$2 or exists(
      select 1 from student_guardians sg join guardians g on g.id=sg.guardian_id where sg.student_id=s.id and g.user_id=$2))`, [user.school_id, user.id]);
    return <><h1>{user.role === 'Parent' ? 'My children' : 'My profile'}</h1>{own.map(s => <p key={s.id}><Link href={`/students/${s.id}`}>{s.first_name} {s.last_name}</Link></p>)}{!own.length && <p>No student is linked to this account. Ask the school office.</p>}{board}</>;
  }
  const rows = await q(`select c.code, count(s.id)::int n from classes c left join students s on s.class_id=c.id and s.status='active'
    where c.school_id=$1 group by c.id order by left(c.code,1),c.code`, [user.school_id]);
  const [{ n }] = await q(`select count(*)::int n from students where school_id=$1 and status='active'`, [user.school_id]);
  const [mix] = await q(`select count(*) filter(where residence='Day')::int as day, count(*) filter(where residence='Boarding')::int boarding from students where school_id=$1 and status='active'`, [user.school_id]);
  const total = letter => rows.filter(r => r.code[0] === letter).reduce((t, r) => t + r.n, 0);
  return <><h1>Welcome, {user.name}</h1><p>{user.role}</p>
    <div className="tiles">{[['Active students', n, ''], ['Primary', total('P'), '?section=P'], ['Secondary', total('S'), '?section=S'], ['Day', mix.day, '?residence=Day'], ['Boarding', mix.boarding, '?residence=Boarding']].map(([label, value, to]) =>
      <Link className="panel tile" key={label} href={`/students${to}`}><p className="number">{value}</p>{label}</Link>)}</div>
    <div className="panel"><h2>Students by class</h2><table><tbody>{rows.map(r => <tr key={r.code}><th>{r.code}</th><td>{r.n}</td>
      <td style={{ width: '70%' }}><span className="bar" style={{ width: `${r.n / Math.max(1, ...rows.map(x => x.n)) * 100}%` }} /></td></tr>)}</tbody></table></div>{board}</>;
}
