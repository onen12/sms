import { test, after } from 'node:test';
import assert from 'node:assert';
import { pool, q } from '../lib/db.mjs';
import { admit } from '../lib/students.mjs';

test('concurrent admissions get unique numbers; LIN cannot repeat', async () => {
  const code = 'TEST' + Date.now();
  const [s] = await q('insert into schools(code,name) values($1,$1) returning id', [code]);
  const user = { school_id: s.id, id: null };
  const d = { first_name: 'Test', last_name: 'Learner', admission_date: '2027-02-01' };
  try {
    const all = await Promise.all(Array.from({ length: 20 }, () => admit(pool, user, d)));
    assert.equal(new Set(all.map(x => x.admission_number)).size, 20);
    assert.ok(all.every(x => x.admission_number.startsWith('ADM/2027/')));
    await admit(pool, user, { ...d, lin: code });
    await assert.rejects(admit(pool, user, { ...d, lin: code.toLowerCase() }), /already recorded/);
  } finally {
    for (const t of ['students', 'sequences']) await q(`delete from ${t} where school_id=$1`, [s.id]);
    await q('delete from schools where id=$1', [s.id]);
  }
});
after(() => pool.end());
