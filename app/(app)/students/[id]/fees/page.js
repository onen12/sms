import { redirect, notFound } from 'next/navigation';
import { requireUser } from '../../../../../lib/auth';
import { q } from '../../../../../lib/db.mjs';
import { accessTo } from '../../../../../lib/access.mjs';

async function open(id) {
  const user = await requireUser();
  const access = await accessTo(user, id);
  if (!access || !(user.permissions.includes('fees.view') || access === 'own')) notFound();
  return { user, manage: user.permissions.includes('fees.manage'), parent: user.role === 'Parent' };
}

export default async function Fees({ params, searchParams }) {
  const id = Number((await params).id) || 0;
  const { manage, parent } = await open(id);
  const { msg } = await searchParams;
  async function pay(form) {
    'use server';
    const { user, manage, parent } = await open(id);
    const amount = Number(form.get('amount')), method = String(form.get('method')), ref = String(form.get('reference') || '').trim();
    const ok = (manage || parent && method !== 'Cash' && ref) && Number.isInteger(amount) && amount > 0 && ['Cash', 'Mobile Money', 'Bank'].includes(method);
    const made = ok ? await q(`insert into payments(student_id,amount,method,reference,status,submitted_by,decided_by) values($1,$2,$3,$4,$5,$6,$7) on conflict do nothing returning id`,
      [id, amount, method, ref, manage ? 'confirmed' : 'pending', user.id, manage ? user.id : null]) : [];
    redirect(`/students/${id}/fees?msg=${made.length ? (manage ? 'Payment recorded.' : 'Sent to the bursar for confirmation.') : 'Not saved. Check the amount and that the transaction ID is new.'}`);
  }
  async function decide(form) {
    'use server';
    const { user, manage } = await open(id);
    const to = String(form.get('to')), from = { confirmed: 'pending', rejected: 'pending', reversed: 'confirmed' }[to];
    if (manage && from) await q('update payments set status=$1,decided_by=$2 where id=$3 and student_id=$4 and status=$5', [to, user.id, Number(form.get('pid')), id, from]);
    redirect(`/students/${id}/fees`);
  }
  const charges = await q('select * from charges where student_id=$1 order by id', [id]);
  const paid = await q('select * from payments where student_id=$1 order by id desc', [id]);
  const sum = list => list.reduce((t, x) => t + Number(x.amount), 0);
  const ugx = n => `UGX ${Number(n).toLocaleString('en-UG')}`;
  const button = (p, to, label) => <form action={decide}><input type="hidden" name="pid" value={p.id} /><input type="hidden" name="to" value={to} /><button>{label}</button></form>;
  return <><h1>Fees</h1><p role="status">{msg}</p><div className="panel"><p className="number">{ugx(sum(charges) - sum(paid.filter(p => p.status === 'confirmed')))}</p><p>balance</p>
    <table><tbody>{charges.map(c => <tr key={c.id}><td>{c.description}</td><td>{ugx(c.amount)}</td></tr>)}</tbody></table></div>
    <div className="panel"><h2>Payments</h2><table><tbody>{paid.map(p => <tr key={p.id}><td>No. {p.id}, {p.created_at}<br />{p.method} {p.reference}</td><td>{ugx(p.amount)}</td><td>{p.status}</td>
      <td>{manage && p.status === 'pending' && <>{button(p, 'confirmed', 'Confirm')}{button(p, 'rejected', 'Reject')}</>}{manage && p.status === 'confirmed' && button(p, 'reversed', 'Reverse')}</td></tr>)}</tbody></table></div>
    {(manage || parent) && <form action={pay} className="panel"><h2>{manage ? 'Record a payment' : 'Report a fees payment'}</h2>{parent && <p>Pay the school by Mobile Money or bank, then enter the transaction ID here. Your balance changes once the bursar confirms it.</p>}
      <label>Amount (UGX)<input name="amount" type="number" min="1" required /></label><label>Method<select name="method"><option>Mobile Money</option><option>Bank</option>{manage && <option>Cash</option>}</select></label>
      <label>Transaction ID<input name="reference" required={parent} /></label><button>{manage ? 'Record payment' : 'Send to bursar'}</button></form>}</>;
}
