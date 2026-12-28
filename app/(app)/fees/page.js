import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser } from '../../../lib/auth';
import { q } from '../../../lib/db.mjs';

export default async function FeesOffice({ searchParams }) {
  const user = await requireUser('fees.view');
  const { msg } = await searchParams;
  async function charge(form) {
    'use server';
    const u = await requireUser('fees.manage');
    const amount = Number(form.get('amount')), text = String(form.get('description')).trim();
    const made = Number.isInteger(amount) && amount > 0 && text ? await q(`insert into charges(student_id,description,amount,created_by)
      select id,$1,$2,$3 from students where school_id=$4 and class_id=$5 and status='active' on conflict do nothing returning id`, [text, amount, u.id, u.school_id, Number(form.get('class'))]) : [];
    redirect(`/fees?msg=${made.length} students charged.`);
  }
  const classes = await q('select id,code from classes where school_id=$1 order by left(code,1),code', [user.school_id]);
  const pending = await q(`select p.id,p.amount,s.id sid,s.admission_number from payments p join students s on s.id=p.student_id where s.school_id=$1 and p.status='pending' order by p.id`, [user.school_id]);
  return <><h1>Fees office</h1><p role="status">{msg}</p><div className="panel"><h2>Payments awaiting confirmation</h2>{pending.map(p => <p key={p.id}><Link href={`/students/${p.sid}/fees`}>{p.admission_number}: UGX {Number(p.amount).toLocaleString('en-UG')}</Link></p>)}{!pending.length && <p>Nothing waiting.</p>}</div>
    {user.permissions.includes('fees.manage') && <form action={charge} className="panel"><h2>Charge a class</h2><label>Class<select name="class">{classes.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label>
      <label>Description, with term and year<input name="description" required /></label><label>Amount (UGX)<input name="amount" type="number" min="1" required /></label><button>Charge class</button></form>}</>;
}
