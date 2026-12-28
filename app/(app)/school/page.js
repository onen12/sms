import { redirect, notFound } from 'next/navigation';
import { requireUser } from '../../../lib/auth';
import { q } from '../../../lib/db.mjs';

export default async function School({ searchParams }) {
  const user = await requireUser('announce');
  const { msg } = await searchParams;
  async function save(form) {
    'use server';
    const u = await requireUser('announce');
    const text = String(form.get('text') || '').trim().slice(0, 100), what = form.get('what'), n = Number(form.get('n'));
    if (what === 'section' && u.permissions.includes('users.manage') && ['P', 'S'].includes(text)) {
      for (let i = 1; i <= (text === 'P' ? 7 : 6); i++) await q('insert into classes(school_id,code) values($1,$2) on conflict do nothing', [u.school_id, text + i]);
      await q(`update schools s set level=case when (select count(distinct left(code,1)) from classes where school_id=s.id)>1 then 'both' else level end where id=$1`, [u.school_id]);
    }
    if (what === 'req' && text) await q('insert into requirements(class_id,item) select id,$1 from classes where id=$2 and school_id=$3 on conflict do nothing', [text, n, u.school_id]);
    if (what === 'band' && text && u.permissions.includes('results.publish') && Number.isInteger(n) && n >= 0 && n <= 100) await q('insert into grade_bands values($1,$2,$3) on conflict(school_id,min_mark) do update set grade=$2', [u.school_id, text, n]);
    if (what === 'delreq') await q('delete from requirements where id=$1 and class_id in (select id from classes where school_id=$2)', [n, u.school_id]);
    if (what === 'delband' && u.permissions.includes('results.publish')) await q('delete from grade_bands where school_id=$1 and min_mark=$2', [u.school_id, n]);
    redirect('/school?msg=Saved.');
  }
  const classes = await q('select id,code from classes where school_id=$1 order by left(code,1),code', [user.school_id]);
  const reqs = await q('select r.id,r.item,c.code from requirements r join classes c on c.id=r.class_id where c.school_id=$1 order by left(c.code,1),c.code,r.item', [user.school_id]);
  const bands = await q('select * from grade_bands where school_id=$1 order by min_mark desc', [user.school_id]);
  const remove = (what, n) => <form action={save}><input type="hidden" name="what" value={what} /><input type="hidden" name="n" value={n} /><button>Remove</button></form>;
  return <><h1>Requirements and grading</h1><p role="status">{msg}</p>
    {user.permissions.includes('users.manage') && [['P', 'Primary (P1 to P7)'], ['S', 'Secondary (S1 to S6)']].filter(([k]) => !classes.some(c => c.code[0] === k)).map(([k, label]) =>
      <form action={save} className="panel" key={k}><h2>Add the {label} section</h2><input type="hidden" name="what" value="section" /><input type="hidden" name="text" value={k} /><button>Add section</button></form>)}
    <form action={save} className="panel"><h2>Add a class requirement</h2><input type="hidden" name="what" value="req" /><label>Class<select name="n">{classes.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label><label>Item and quantity<input name="text" required /></label><button>Add requirement</button></form>
    <div className="panel"><table><tbody>{reqs.map(r => <tr key={r.id}><th>{r.code}</th><td>{r.item}</td><td>{remove('delreq', r.id)}</td></tr>)}</tbody></table></div>
    {user.permissions.includes('results.publish') && <><form action={save} className="panel"><h2>Grading scale</h2><input type="hidden" name="what" value="band" /><label>Grade<input name="text" required /></label><label>Lowest mark for this grade (%)<input name="n" type="number" min="0" max="100" required /></label><button>Save grade</button></form>
      <div className="panel"><table><tbody>{bands.map(b => <tr key={b.min_mark}><th>{b.grade}</th><td>from {b.min_mark}%</td><td>{remove('delband', b.min_mark)}</td></tr>)}</tbody></table></div></>}</>;
}
