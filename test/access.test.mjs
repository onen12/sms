import { test, after } from 'node:test';
import assert from 'node:assert';
import { pool, q } from '../lib/db.mjs';
import { accessTo } from '../lib/access.mjs';

test('teacher loses a student who leaves the course', async () => {
  const tag = 'ACC' + Date.now();
  const one = async (sql, p) => (await q(sql + ' returning id', p))[0].id;
  const school = await one('insert into schools(code,name) values($1,$1)', [tag]);
  const teacher = await one(`insert into users(school_id,role_id,name,email,password_hash) select $1,id,'T',$2,'x' from roles where name='Teacher'`, [school, tag]);
  const cls = await one(`insert into classes(school_id,code) values($1,'S1')`, [school]);
  const student = await one(`insert into students(school_id,admission_number,student_number,first_name,last_name,admission_date,class_id) values($1,$2,$2,'A','B',current_date,$3)`, [school, tag, cls]);
  const course = await one(`insert into courses(school_id,class_id,name,year,teacher_id) values($1,$2,'Maths',2027,$3)`, [school, cls, teacher]);
  const user = { id: teacher, school_id: school, role: 'Teacher', permissions: [] };
  try {
    assert.equal(await accessTo(user, student), null);
    await q('insert into course_students(course_id,student_id) values($1,$2)', [course, student]);
    assert.equal(await accessTo(user, student), 'course');
    await q('update course_students set left_on=current_date where course_id=$1', [course]);
    assert.equal(await accessTo(user, student), null);
    assert.equal(await accessTo({ ...user, role: 'Parent' }, student), null);
  } finally {
    await q('delete from course_students where course_id=$1', [course]);
    for (const t of ['courses', 'students', 'classes', 'users']) await q(`delete from ${t} where school_id=$1`, [school]);
    await q('delete from schools where id=$1', [school]);
  }
});
after(() => pool.end());
