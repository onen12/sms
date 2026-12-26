import { redirect } from 'next/navigation';
import { requireUser } from '../../../lib/auth';
import { q } from '../../../lib/db.mjs';

export default async function Setup() {
  const user = await requireUser('users.manage');
  async function save(form) {
    'use server';
    const u = await requireUser('users.manage');
    const level = form.get('level');
    const p = 'P1 P2 P3 P4 P5 P6 P7'.split(' '), s = 'S1 S2 S3 S4 S5 S6'.split(' ');
    const codes = { primary: p, secondary: s, both: [...p, ...s] }[level];
    if (codes && (await q('update schools set level=$1 where id=$2 and level is null returning id', [level, u.school_id])).length)
      for (const c of codes) await q('insert into classes(school_id,code) values($1,$2) on conflict do nothing', [u.school_id, c]);
    redirect('/');
  }
  const [{ level }] = await q('select level from schools where id=$1', [user.school_id]);
  if (level) redirect('/');
  return <form action={save} className="panel"><h1>What kind of school is this?</h1><p>This creates your classes and cannot be changed here later.</p>
    <label>School type<select name="level" required><option value="">Choose</option><option value="primary">Primary (P1 to P7)</option><option value="secondary">Secondary (S1 to S6)</option><option value="both">Both</option></select></label><button>Save school type</button></form>;
}
