import { redirect } from 'next/navigation';
import { requireUser } from '../../../../lib/auth';
import { q } from '../../../../lib/db.mjs';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { accessTo } from '../../../../lib/access.mjs';

export default async function Student({ params }) {
  const user = await requireUser();
  const id = Number((await params).id) || 0;
  const access = await accessTo(user, id);
  if (!access) notFound();
  const manage = user.permissions.includes('students.manage');
  async function guardian(form) {
    'use server';
    const u = await requireUser('students.manage');
    const [name, phone, rel] = ['name', 'phone', 'relationship'].map(k => String(form.get(k) || '').trim());
    if (await accessTo(u, id) && name && phone) await q(`with g as (insert into guardians(school_id,name,phone) values($1,$2,$3)
      on conflict(school_id,phone,name) do update set name=excluded.name returning id)
      insert into student_guardians select $4,id,$5 from g on conflict do nothing`, [u.school_id, name, phone, id, rel]);
    redirect(`/students/${id}`);
  }
  async function photo(form) {
    'use server';
    const u = await requireUser('students.manage');
    const file = form.get('photo');
    const data = Buffer.from(await file.arrayBuffer());
    const mime = data[0] === 0xff && data[1] === 0xd8 ? 'image/jpeg' : data.subarray(1, 4).toString() === 'PNG' ? 'image/png' : null;
    if (await accessTo(u, id) && mime && data.length <= 500000) await q('insert into student_photos values($1,$2,$3) on conflict(student_id) do update set mime=$2,data=$3', [id, mime, data]);
    redirect(`/students/${id}`);
  }
  async function withdraw() {
    'use server';
    const u = await requireUser('students.manage');
    if (await accessTo(u, id)) {
      await q(`update students set status='withdrawn' where id=$1`, [id]);
      await q('update course_students set left_on=current_date where student_id=$1 and left_on is null', [id]);
    }
    redirect(`/students/${id}`);
  }
  const [s] = await q('select s.*,c.code from students s left join classes c on c.id=s.class_id where s.id=$1', [id]);
  const needs = access === 'course' ? [] : await q('select item from requirements where class_id=$1 order by item', [s.class_id]);
  const facts = { 'Admission number': s.admission_number, Class: s.code, Section: s.code && (s.code[0] === 'P' ? 'Primary' : 'Secondary'), 'Day or boarding': s.residence, Status: s.status };
  if (access === 'full' || access === 'own') Object.assign(facts, { 'Student number': s.student_number, Gender: s.gender, 'Date of birth': s.date_of_birth, 'Admission date': s.admission_date, LIN: s.lin && `${s.lin} (${s.lin_status})` });
  if (s.dormitory) facts.Dormitory = s.dormitory;
  const guardians = access === 'course' ? [] : await q('select g.name,g.phone,sg.relationship from student_guardians sg join guardians g on g.id=sg.guardian_id where student_id=$1', [id]);
  return <><h1>{s.first_name} {s.last_name}</h1><p>{(access === 'own' || access === 'course' || user.permissions.includes('results.view')) && <Link className="button" href={`/students/${id}/report`}>Attendance and results</Link>} {(access === 'own' || user.permissions.includes('results.view')) && <Link className="button" href={`/students/${id}/card-report`}>Report card</Link>} {(access === 'own' || user.permissions.includes('fees.view')) && <Link className="button" href={`/students/${id}/fees`}>Fees</Link>}</p><div className="panel"><img src={`/students/${id}/photo`} alt="Student photo" width="120" />
    <table><tbody>{Object.entries(facts).map(([k, v]) => <tr key={k}><th>{k}</th><td>{v || 'Not recorded'}</td></tr>)}</tbody></table>
    {needs.length > 0 && <><h2>Requirements for {s.code}</h2><ul>{needs.map(r => <li key={r.item}>{r.item}</li>)}</ul></>}
    {guardians.map(g => <p key={g.phone + g.name}>{g.relationship || 'Guardian'}: {g.name}, {g.phone}</p>)}</div>
    {manage && <><p><Link className="button" href={`/students/${id}/card`}>ID card</Link> <Link className="button" href={`/students/${id}/edit`}>Edit details</Link></p>
      <form action={photo} className="panel"><label>Photo (JPG or PNG, under 500 KB)<input type="file" name="photo" accept="image/jpeg,image/png" required /></label><button>Upload photo</button></form>
      <form action={guardian} className="panel"><label>Guardian name<input name="name" required /></label><label>Phone<input name="phone" required /></label><label>Relationship<input name="relationship" /></label><button>Add guardian</button></form>
      {s.status === 'active' && <form action={withdraw}><button>Withdraw student</button></form>}</>}</>;
}
