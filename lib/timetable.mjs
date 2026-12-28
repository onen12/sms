// Refuses a lesson that double-books a teacher, room, student or (unless parallel) class.
export async function addLesson(pool, schoolId, d) {
  const course = Number(d.course), day = Number(d.day), room = (d.room || '').trim().toUpperCase();
  if (!(day >= 1 && day <= 6) || !d.starts || !(d.ends > d.starts)) throw new Error('Check the day and times.');
  const db = await pool.connect();
  try {
    await db.query('begin');
    await db.query('select pg_advisory_xact_lock(7001,$1)', [schoolId]);
    const { rows: [c] } = await db.query('select * from courses where id=$1 and school_id=$2 and ended_on is null', [course, schoolId]);
    if (!c) throw new Error('Choose a current course.');
    const { rows: [hit] } = await db.query(`select k.code, x.name,
        x.teacher_id=$5 teacher, $7<>'' and l.room=$7 room
      from lessons l join courses x on x.id=l.course_id join classes k on k.id=x.class_id
      where x.school_id=$1 and x.ended_on is null and l.day=$2 and l.starts<$4::time and l.ends>$3::time
        and (x.teacher_id=$5 or ($7<>'' and l.room=$7) or (x.class_id=$6 and not $9) or x.id=$8 or exists(
          select 1 from course_students a join course_students b on a.student_id=b.student_id
          where a.course_id=x.id and b.course_id=$8 and a.left_on is null and b.left_on is null))
      limit 1`, [schoolId, day, d.starts, d.ends, c.teacher_id, c.class_id, room, course, d.parallel === 'on']);
    if (hit) throw new Error(`Clash with ${hit.code} ${hit.name}: ${hit.teacher ? 'same teacher' : hit.room ? 'same room' : 'same class or students'}.`);
    await db.query('insert into lessons(course_id,day,starts,ends,room) values($1,$2,$3,$4,$5)', [course, day, d.starts, d.ends, room]);
    await db.query('commit');
  } catch (e) { await db.query('rollback'); throw e; }
  finally { db.release(); }
}
