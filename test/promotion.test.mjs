import { test, after } from 'node:test';
import assert from 'node:assert';
import { pool, q } from '../lib/db.mjs';
import { admit, update, promote } from '../lib/students.mjs';

test('corrections are logged and nobody is promoted twice', async () => {
  const tag = 'PRO' + Date.now();
  const one = async (sql, p) => (await q(sql + ' returning id', p))[0].id;
  const school = await one('insert into schools(code,name) values($1,$1)', [tag]);
  const s1 = await one(`insert into classes(school_id,code) values($1,'S1')`, [school]);
  const s2 = await one(`insert into classes(school_id,code) values($1,'S2')`, [school]);
  const s3 = await one(`insert into classes(school_id,code) values($1,'S3')`, [school]);
  const user = { school_id: school, id: null };
  try {
    const s = await admit(pool, user, { first_name: 'Wrong', last_name: 'Name', admission_date: '2027-02-01', class_id: s1 });
    await update(pool, user, s.id, { first_name: 'Right', last_name: 'Name', class_id: s1 });
    assert.equal((await q('select field from change_log where student_id=$1', [s.id])).length, 1);
    assert.equal(await promote(pool, user, s1, s2, [s.id], 2027), 1);
    assert.equal(await promote(pool, user, s2, s3, [s.id], 2027), 0);
  } finally {
    await q('delete from change_log where student_id in (select id from students where school_id=$1)', [school]);
    for (const t of ['students', 'sequences', 'classes']) await q(`delete from ${t} where school_id=$1`, [school]);
    await q('delete from schools where id=$1', [school]);
  }
});
after(() => pool.end());
