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
      `insert into students(school_id,admission_number,student_number,first_name,last_name,gender,date_of_birth,admission_date,lin,class_id,created_by,residence,dormitory)
       values($1,$2,$3,$4,$5,$6,$7,$8,$9,(select id from classes where id=$10 and school_id=$1),$11,$12,$13) returning *`,
      [user.school_id, await next('admission', 'ADM'), await next('student', 'STU'), first, last, d.gender || null,
       d.date_of_birth || null, d.admission_date, d.lin?.trim().toUpperCase() || null, Number(d.class_id) || null, user.id, d.residence === 'Boarding' ? 'Boarding' : 'Day', d.residence === 'Boarding' && d.dormitory?.trim() || null]);
    await db.query('commit');
    return rows[0];
  } catch (e) {
    await db.query('rollback');
    if (e.constraint === 'students_lin_key') throw new Error('That LIN is already recorded for another student.');
    throw e;
  } finally { db.release(); }
}

async function tx(pool, work) {
  const db = await pool.connect();
  try { await db.query('begin'); const out = await work(db); await db.query('commit'); return out; }
  catch (e) { await db.query('rollback'); throw e; }
  finally { db.release(); }
}
const leave = (db, id) => db.query('update course_students set left_on=current_date where student_id=$1 and left_on is null', [id]);

export const update = (pool, user, id, d) => tx(pool, async db => {
  const { rows: [s] } = await db.query('select * from students where id=$1 and school_id=$2 for update', [id, user.school_id]);
  if (!s) throw new Error('Student not found.');
  const next = { first_name: d.first_name?.trim(), last_name: d.last_name?.trim(), gender: d.gender || null,
    date_of_birth: d.date_of_birth || null, lin: d.lin?.trim().toUpperCase() || null, class_id: Number(d.class_id) || null,
    residence: d.residence ? (d.residence === 'Boarding' ? 'Boarding' : 'Day') : s.residence,
    dormitory: d.residence === 'Day' ? null : d.dormitory === undefined ? s.dormitory : d.dormitory.trim() || null };
  if (!next.first_name || !next.last_name) throw new Error('Enter the first and last name.');
  const changed = Object.keys(next).filter(k => next[k] !== s[k]);
  if (next.class_id && !(await db.query('select 1 from classes where id=$1 and school_id=$2', [next.class_id, user.school_id])).rowCount) throw new Error('Unknown class.');
  for (const k of changed) {
    await db.query(`update students set ${k}=$1 where id=$2`, [next[k], id]);
    await db.query('insert into change_log(student_id,field,old_value,new_value,changed_by) values($1,$2,$3,$4,$5)', [id, k, s[k], next[k], user.id]);
  }
  if (changed.includes('lin')) await db.query(`update students set lin_status='pending' where id=$1`, [id]);
  if (changed.includes('class_id')) await leave(db, id);
});

// to = a class id, or 'completed'. A student moves at most once per year.
export const promote = (pool, user, from, to, ids, year) => tx(pool, async db => {
  const done = to === 'completed';
  if (!done && (Number(to) === from || !(await db.query('select 1 from classes where id=$1 and school_id=$2', [Number(to), user.school_id])).rowCount)) throw new Error('Choose a different class.');
  const { rows } = await db.query(`update students set class_id=case when $1 then class_id else $2::int end, status=case when $1 then 'completed' else status end, promoted_year=$3
    where school_id=$4 and class_id=$5 and status='active' and id=any($6::int[]) and promoted_year is distinct from $3 returning id`,
    [done, done ? null : Number(to), year, user.school_id, from, ids]);
  for (const s of rows) {
    await leave(db, s.id);
    await db.query('insert into change_log(student_id,field,old_value,new_value,changed_by) values($1,$2,$3,$4,$5)', [s.id, 'promotion', from, to, user.id]);
  }
  return rows.length;
});
