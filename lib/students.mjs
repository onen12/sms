export async function admit(pool, user, d) {
  const first = d.first_name?.trim(), last = d.last_name?.trim();
  if (!first || !last) throw new Error('Enter the first and last name.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.admission_date || '')) throw new Error('Enter the admission date.');
  const year = d.admission_date.slice(0, 4);
  const db = await pool.connect();
  try {
    await db.query('begin');
    const next = async (kind, prefix) => {
      const { rows } = await db.query(
        `insert into sequences values($1,$2,1) on conflict(school_id,key) do update set value=sequences.value+1 returning value`,
        [user.school_id, `${kind}-${year}`]);
      return `${prefix}/${year}/${String(rows[0].value).padStart(5, '0')}`;
    };
    const { rows } = await db.query(
      `insert into students(school_id,admission_number,student_number,first_name,last_name,gender,date_of_birth,admission_date,lin,class_id,created_by)
       values($1,$2,$3,$4,$5,$6,$7,$8,$9,(select id from classes where id=$10 and school_id=$1),$11) returning *`,
      [user.school_id, await next('admission', 'ADM'), await next('student', 'STU'), first, last, d.gender || null,
       d.date_of_birth || null, d.admission_date, d.lin?.trim().toUpperCase() || null, Number(d.class_id) || null, user.id]);
    await db.query('commit');
    return rows[0];
  } catch (e) {
    await db.query('rollback');
    if (e.constraint === 'students_lin_key') throw new Error('That LIN is already recorded for another student.');
    throw e;
  } finally { db.release(); }
}
