import { test, after } from 'node:test';
import assert from 'node:assert';
import { pool, q } from '../lib/db.mjs';
import { addLesson } from '../lib/timetable.mjs';

test('a teacher cannot be double booked, even by simultaneous requests', async () => {
  const tag = 'TT' + Date.now();
  const one = async (sql, p) => (await q(sql + ' returning id', p))[0].id;
  const school = await one('insert into schools(code,name) values($1,$1)', [tag]);
  const teacher = await one(`insert into users(school_id,role_id,name,email,password_hash) select $1,id,'T',$2,'x' from roles where name='Teacher'`, [school, tag]);
  const course = async code => one(`insert into courses(school_id,class_id,name,year,teacher_id) values($1,$2,'Maths',2027,$3)`,
    [school, await one('insert into classes(school_id,code) values($1,$2)', [school, code]), teacher]);
  const a = await course('S1'), b = await course('S2');
  const at = c => ({ course: c, day: 1, starts: '08:00', ends: '09:00' });
  try {
    const out = await Promise.allSettled([addLesson(pool, school, at(a)), addLesson(pool, school, at(b))]);
    assert.equal(out.filter(x => x.status === 'fulfilled').length, 1);
    await addLesson(pool, school, { ...at(b), starts: '09:00', ends: '10:00' });
  } finally {
    await q('delete from lessons where course_id in (select id from courses where school_id=$1)', [school]);
    for (const t of ['courses', 'classes', 'users']) await q(`delete from ${t} where school_id=$1`, [school]);
    await q('delete from schools where id=$1', [school]);
  }
});
after(() => pool.end());
